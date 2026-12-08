import { buildRankingsHash } from "../router.mjs";
import {
  attachDeltas,
  filterRows,
  languageCounts,
  mergeCategoryRows,
  paginate,
  rankRows,
  sortRows,
} from "../metrics.mjs";
import {
  daysBetweenKeys,
  formatCompact,
  formatScore,
  formatSigned,
  todayKey,
} from "../format.mjs";
import {
  categoryLabel,
  localizedAge,
  localizedDate,
  localizedRelative,
  t,
} from "../i18n.mjs";
import {
  categoryTabs,
  deltaSpan,
  el,
  emptyBlock,
  heatCell,
  iconSearch,
  languageCell,
  notice,
  rankingsSkeleton,
  repoLink,
  setDocumentTitle,
  setSnapshotChip,
} from "../ui.mjs";
import { VOTE_CHANGE_EVENT, voteMatches, voteStore } from "../vote.mjs";

const PAGE_SIZE = 25;
const selectionsByCategory = new Map();

export function skeleton() {
  return rankingsSkeleton();
}

function sortHeader(key, label, state, onSort, className = "") {
  const active = state.sort === key;
  const th = el(
    "th",
    {
      class: `sortable ${className}`.trim(),
      scope: "col",
      "aria-sort": active
        ? state.dir === "asc"
          ? "ascending"
          : "descending"
        : null,
    },
    el(
      "button",
      { type: "button", "data-sort-key": key, onClick: () => onSort(key) },
      label,
      active
        ? el("span", {
            class: "sort-indicator",
            "aria-hidden": "true",
            text: state.dir === "asc" ? "↑" : "↓",
          })
        : null
    )
  );
  return th;
}

function plainHeader(label, className = "") {
  return el("th", { scope: "col", class: className }, label);
}

function compareCheckbox(row, selected, onToggle, prefix = "row", visibleLabel = false) {
  const id = `${prefix}-compare-${row.key.replace(/[^a-z0-9]+/g, "-")}`;
  const checked = selected.has(row.key);
  const disabled = !checked && selected.size >= 2;
  const input = el("input", {
    type: "checkbox",
    id,
    checked,
    disabled,
    "data-compare-key": row.key,
    "aria-label": t("Compare {name}", { name: row.name }),
  });
  input.addEventListener("change", () => onToggle(row, input));
  return el(
    "span",
    { class: "compare-check" },
    input,
    el("label", {
      class: visibleLabel ? "compare-caption" : "visually-hidden",
      for: id,
      text: visibleLabel
        ? t("Compare")
        : t("Compare {name}", { name: row.name }),
    })
  );
}

function pickMark(row, category, todayVote) {
  return voteMatches(todayVote, category, row.name)
    ? el("span", { class: "pick-mark", text: t("Your pick") })
    : null;
}

function tableRow(row, { category, selected, onToggle, previousDate, previousError, todayVote }) {
  const deltaTitle = row.inPrevious
    ? t("Since {date}", { date: localizedDate(previousDate) })
    : previousError
      ? t("The earlier snapshot could not be read")
      : previousDate
        ? t("Not present in the earlier snapshot")
        : t("No earlier snapshot");
  const rank = row.heatRank === null ? "—" : String(row.heatRank).padStart(2, "0");
  const lastCommit = row.lastActivity.commit ? (
    el(
      "time",
      {
        datetime: row.lastActivity.commit,
        title: row.lastActivity.commit,
      },
      localizedRelative(row.lastActivity.commit)
    )
  ) : (
    "—"
  );

  return el(
    "tr",
    {
      class: selected.has(row.key) ? "is-selected" : null,
      "data-row-key": row.key,
    },
    el(
      "td",
      { class: "compare-check-cell" },
      compareCheckbox(row, selected, onToggle, "table")
    ),
    el("td", { class: "rank-cell num", text: rank }),
    el(
      "td",
      { class: "project-cell" },
      repoLink(row, category),
      pickMark(row, category, todayVote)
    ),
    el("td", {}, languageCell(row)),
    el("td", { class: "num" }, heatCell(row)),
    el("td", { class: "num", title: deltaTitle }, deltaSpan(row.delta?.stars ?? null)),
    el("td", { class: "num mono", text: formatCompact(row.metrics.stars) }),
    el("td", { class: "num mono", text: formatCompact(row.metrics.forks) }),
    el("td", { class: "num last-commit" }, lastCommit)
  );
}

function cardItem(row, { category, selected, onToggle, previousDate, previousError, todayVote }) {
  const deltaTitle = row.inPrevious
    ? t("Since {date}", { date: localizedDate(previousDate) })
    : previousError
      ? t("The earlier snapshot could not be read")
      : previousDate
        ? t("Not present in the earlier snapshot")
        : t("No earlier snapshot");

  return el(
    "li",
    {
      class: selected.has(row.key) ? "rank-card is-selected" : "rank-card",
      "data-row-key": row.key,
    },
    el(
      "div",
      { class: "rank-card-top" },
      el("span", {
        class: "rank-card-rank",
        text:
          row.heatRank === null
            ? t("Not scored")
            : t("Heat #{rank}", {
                rank: String(row.heatRank).padStart(2, "0"),
              }),
      }),
      row.heat ? el("span", { class: "mono", text: formatScore(row.heat.total) }) : null
    ),
    el(
      "div",
      { class: "rank-card-title" },
      repoLink(row, category, "rank-card-name"),
      pickMark(row, category, todayVote)
    ),
    el(
      "div",
      { class: "rank-card-metrics" },
      el("span", {}, el("strong", { text: formatCompact(row.metrics.stars) }), t("Stars")),
      el(
        "span",
        { title: deltaTitle },
        el("strong", { text: formatSigned(row.delta?.stars ?? null) }),
        t("Δ stars")
      ),
      el("span", {}, el("strong", { text: formatCompact(row.metrics.forks) }), t("Forks"))
    ),
    el(
      "div",
      { class: "rank-card-foot" },
      el(
        "span",
        { class: "rank-card-foot-meta" },
        languageCell(row),
        row.lastActivity.commit
          ? ` · ${localizedRelative(row.lastActivity.commit)}`
          : ""
      ),
      compareCheckbox(row, selected, onToggle, "card", true)
    )
  );
}

function compareSummary(a, b) {
  const heatDelta = (value) => Number(value.toFixed(2)).toString();
  const comparisons = [
    ["heat", a.heat?.total, b.heat?.total, heatDelta],
    ["stars", a.metrics.stars, b.metrics.stars, formatCompact],
    ["forks", a.metrics.forks, b.metrics.forks, formatCompact],
    ["mentionable users", a.metrics.contributors, b.metrics.contributors, formatCompact],
    ["star change", a.delta?.stars, b.delta?.stars, formatCompact],
  ];
  const groups = new Map();
  let comparable = 0;
  for (const [label, aValue, bValue, formatter] of comparisons) {
    if (!Number.isFinite(aValue) || !Number.isFinite(bValue)) continue;
    comparable += 1;
    if (aValue === bValue) continue;
    const winner = aValue > bValue ? a : b;
    const leads = groups.get(winner.name) || [];
    leads.push(
      t("{label} by {value}", {
        label: t(label),
        value: formatter(Math.abs(aValue - bValue)),
      })
    );
    groups.set(winner.name, leads);
  }
  const parts = [...groups.entries()].map(([name, leads]) =>
    t("{name} leads {leads}", {
      name,
      leads: leads.join(t(", ")),
    })
  );
  let summary;
  if (comparable === 0) {
    summary = t("No shared numeric metrics are available to compare.");
  } else if (parts.length === 0) {
    summary = t("The two projects are tied on the available headline metrics.");
  } else {
    summary = parts.join(t(". ")) + t(".");
  }
  return el("p", { class: "compare-summary" }, summary);
}

function compareDialog(selected, category, context) {
  const dialog = el("dialog", { "aria-label": t("Compare projects") });
  const body = el("div", { class: "dialog-body" });
  function closeDialog() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }
  const close = el(
    "button",
    { class: "button button-quiet", type: "button" },
    t("Close")
  );
  close.addEventListener("click", closeDialog);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeDialog();
  });

  const entries = [...selected.values()];
  if (entries.length !== 2) return { dialog, open: () => {} };

  const columns = entries.map((row) => {
    const metrics = [
      [t("Heat"), formatScore(row.heat?.total)],
      [t("{period} heat", { period: t("1-day") }), formatScore(row.heat?.oneDay)],
      [t("{period} heat", { period: t("3-day") }), formatScore(row.heat?.threeDay)],
      [t("{period} heat", { period: t("7-day") }), formatScore(row.heat?.sevenDay)],
      [t("Stars"), formatCompact(row.metrics.stars)],
      [t("Star change"), formatSigned(row.delta?.stars ?? null)],
      [t("Forks"), formatCompact(row.metrics.forks)],
      [t("Mentionable users"), formatCompact(row.metrics.contributors)],
      [
        t("Created"),
        row.createdAt
          ? localizedDate(row.createdAt.slice(0, 10).replace(/-/g, ""))
          : "—",
      ],
      [
        t("Last commit"),
        row.lastActivity.commit
          ? localizedRelative(row.lastActivity.commit)
          : "—",
      ],
    ];

    return el(
      "div",
      { class: "compare-project" },
      el("h3", {}, repoLink(row, category, "compare-name")),
      languageCell(row),
      el(
        "a",
        {
          class: "button",
          href: row.url || `https://github.com/${row.name}`,
          target: "_blank",
          rel: "noopener noreferrer",
        },
        t("View on GitHub") + " ↗"
      ),
      el(
        "dl",
        { class: "compare-metrics" },
        ...metrics.flatMap(([label, value]) => [
          el("div", { class: "compare-metric" }, el("dt", { text: label }), el("dd", { text: value })),
        ])
      )
    );
  });

  let baselineNote;
  if (context.previousError) {
    baselineNote = t(
      "The earlier snapshot could not be read, so star changes are unavailable. Period heat values are shown as stored by the scoring run."
    );
  } else if (!context.previousDate) {
    baselineNote = t(
      "There is no earlier snapshot for star changes. Period heat values are shown as stored; equal 1-, 3- and 7-day values can reflect a missing baseline."
    );
  } else {
    baselineNote = t(
      "Star changes compare {previous} with {current}. Period heat values are shown as stored by the scoring run.",
      {
        previous: localizedDate(context.previousDate),
        current: localizedDate(context.date),
      }
    );
  }
  if (context.heatDate && context.heatDate !== context.date) {
    baselineNote += t(" Heat is from {date}, which differs from the snapshot date.", {
      date: localizedDate(context.heatDate),
    });
  }

  body.append(
    compareSummary(entries[0], entries[1]),
    el("p", { class: "dialog-note", text: baselineNote }),
    el("div", { class: "compare-grid" }, ...columns)
  );
  dialog.append(
    el(
      "div",
      { class: "dialog-head" },
      el("h2", { class: "dialog-title", text: t("Compare projects") }),
      close
    ),
    body
  );

  return {
    dialog,
    open: () => {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    },
  };
}

export async function render(root, { category, state, client, signal }) {
  const bundle = await client.bundle(category, {
    signal,
    withPrevious: true,
  });
  const rows = rankRows(
    attachDeltas(
      mergeCategoryRows(bundle.snapshot, bundle.heatRows, bundle.historyRows),
      bundle.previousRows
    )
  );
  const scoredCount = rows.filter((row) => row.heat?.total !== null && row.heat?.total !== undefined).length;
  const gapDays = bundle.previousDate
    ? daysBetweenKeys(bundle.previousDate, bundle.date)
    : null;
  const ageDays = Math.max(0, daysBetweenKeys(bundle.date, todayKey()) ?? 0);
  const heatMismatch =
    bundle.heatDate && bundle.heatDate !== bundle.date
      ? bundle.heatDate
      : null;
  let todayVote = voteStore.getToday();
  let selected = selectionsByCategory.get(category);
  if (!selected) {
    selected = new Map();
    selectionsByCategory.set(category, selected);
  }
  for (const key of [...selected.keys()]) {
    const fresh = rows.find((row) => row.key === key);
    if (fresh) selected.set(key, fresh);
    else selected.delete(key);
  }
  const current = {
    q: state.q,
    lang: state.lang,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
  };
  let searchTimer = null;

  setSnapshotChip(bundle.date);
  setDocumentTitle(t("Rankings · {category}", { category: categoryLabel(category) }));

  const searchInput = el("input", {
    class: "text-input",
    type: "search",
    value: current.q,
    placeholder: t("Search owner or repository"),
    "aria-label": t("Search repositories"),
    autocomplete: "off",
    spellcheck: "false",
  });
  const languageSelect = el(
    "select",
    { class: "select-input", "aria-label": t("Filter by language") },
    el("option", { value: "", text: t("All languages") }),
    ...languageCounts(rows).map((entry) =>
      el("option", {
        value: entry.language,
        text: t("{language} ({count})", {
          language: entry.language,
          count: entry.count,
        }),
        selected: entry.language === current.lang,
      })
    )
  );
  if (current.lang && !languageCounts(rows).some((entry) => entry.language === current.lang)) {
    languageSelect.append(
      el("option", {
        value: current.lang,
        text: t("{language} ({count})", { language: current.lang, count: 0 }),
        selected: true,
      })
    );
  }

  const resultCount = el("p", { class: "result-count", "aria-live": "polite" });
  const tbody = el("tbody");
  const cardList = el("ol", { class: "rank-cards" });
  const paginationInfo = el("span", { class: "pagination-info" });
  const prevButton = el(
    "button",
    { class: "button", type: "button" },
    t("← Previous")
  );
  const nextButton = el("button", { class: "button", type: "button" }, t("Next →"));
  const compareTray = el("div", { class: "compare-tray", hidden: true });
  const compareTrayText = el("p", { class: "compare-tray-text" });
  const compareButton = el(
    "button",
    { class: "button button-primary", type: "button", disabled: true },
    t("Compare")
  );
  const clearButton = el(
    "button",
    { class: "button button-quiet", type: "button" },
    t("Clear")
  );

  compareTray.append(
    compareTrayText,
    el(
      "div",
      { class: "compare-tray-actions" },
      compareButton,
      clearButton
    )
  );

  const thead = el("thead");
  const table = el(
    "table",
    { class: "rank-table" },
    el("caption", {
      class: "visually-hidden",
      text: t("Repositories in the current snapshot"),
    }),
    thead,
    tbody
  );

  const mobileSort = el(
    "select",
    { class: "select-input mobile-sort", "aria-label": t("Sort repositories") },
    ...[
      ["heat", "desc", "Heat: high to low"],
      ["heat", "asc", "Heat: low to high"],
      ["stars", "desc", "Stars: high to low"],
      ["stars", "asc", "Stars: low to high"],
      ["deltaStars", "desc", "Star change: high to low"],
      ["deltaStars", "asc", "Star change: low to high"],
      ["forks", "desc", "Forks: high to low"],
      ["forks", "asc", "Forks: low to high"],
      ["lastCommit", "desc", "Last commit: newest"],
      ["lastCommit", "asc", "Last commit: oldest"],
      ["name", "asc", "Project: A to Z"],
      ["name", "desc", "Project: Z to A"],
    ].map(([key, dir, label]) =>
      el("option", {
        value: `${key}:${dir}`,
        text: t(label),
        selected: current.sort === key && current.dir === dir,
      })
    )
  );

  const toolbar = el(
    "div",
    { class: "toolbar" },
    el("div", { class: "search-field" }, iconSearch(), searchInput),
    languageSelect,
    mobileSort,
    resultCount
  );

  const compareTraySlot = el("div");
  const listSection = el(
    "section",
    { class: "rankings-list", "aria-label": t("Repository rankings") },
    el("div", { class: "table-scroll" }, table),
    cardList
  );

  const pagination = el(
    "div",
    { class: "pagination" },
    paginationInfo,
    el("div", { class: "pagination-actions" }, prevButton, nextButton)
  );

  function syncHash(push) {
    const hash = buildRankingsHash(category, current);
    if (push) window.history.pushState(null, "", hash);
    else window.history.replaceState(null, "", hash);
  }

  function filteredPage() {
    const filtered = filterRows(rows, {
      query: current.q,
      language: current.lang,
    });
    const sorted = sortRows(filtered, {
      key: current.sort,
      direction: current.dir,
    });
    const page = paginate(sorted, current.page, PAGE_SIZE);
    if (page.page !== current.page) {
      current.page = page.page;
      syncHash(false);
    }
    return { filtered, page };
  }

  function updateCompareUI() {
    for (const input of root.querySelectorAll("[data-compare-key]")) {
      const row = rows.find((candidate) => candidate.key === input.dataset.compareKey);
      const isSelected = selected.has(input.dataset.compareKey);
      input.checked = isSelected;
      input.disabled = !isSelected && selected.size >= 2;
      if (row) {
        const container = input.closest("tr, li");
        container?.classList.toggle("is-selected", isSelected);
      }
    }

    compareTray.hidden = selected.size === 0;
    compareButton.disabled = selected.size !== 2;
    if (selected.size === 0) {
      compareTrayText.textContent = "";
    } else if (selected.size === 1) {
      compareTrayText.textContent = t("1 selected · choose one more");
    } else {
      compareTrayText.textContent = t("2 selected · ready to compare");
    }
  }

  function toggleSelection(row) {
    if (selected.has(row.key)) selected.delete(row.key);
    else if (selected.size < 2) selected.set(row.key, row);
    updateCompareUI();
  }

  function renderHeader(focusKey = null) {
    thead.replaceChildren(
      el(
        "tr",
        {},
        el("th", { scope: "col", class: "compare-check-cell" }, t("Compare")),
        el("th", { scope: "col", class: "rank-cell num" }, t("Heat rank")),
        sortHeader("name", t("Project"), current, onSort),
        plainHeader(t("Language")),
        sortHeader("heat", t("Heat"), current, onSort, "num"),
        sortHeader("deltaStars", t("Δ stars"), current, onSort, "num"),
        sortHeader("stars", t("Stars"), current, onSort, "num"),
        sortHeader("forks", t("Forks"), current, onSort, "num"),
        sortHeader("lastCommit", t("Last commit"), current, onSort, "num")
      )
    );
    if (focusKey) {
      thead
        .querySelector(`button[data-sort-key="${focusKey}"]`)
        ?.focus();
    }
  }

  function renderRows() {
    todayVote = voteStore.getToday();
    const { filtered, page } = filteredPage();
    const rowOptions = {
      category,
      selected,
      onToggle: toggleSelection,
      previousDate: bundle.previousDate,
      previousError: bundle.previousError,
      todayVote,
    };

    tbody.replaceChildren(
      ...page.items.map((row) => tableRow(row, rowOptions))
    );
    cardList.replaceChildren(
      ...page.items.map((row) => cardItem(row, rowOptions))
    );

    const first = page.total === 0 ? 0 : (page.page - 1) * PAGE_SIZE + 1;
    const last = Math.min(page.total, page.page * PAGE_SIZE);
    const filteredScored = filtered.filter(
      (row) => row.heat?.total !== null && row.heat?.total !== undefined
    ).length;
    const pageLabel =
      page.pageCount > 1
        ? t(" · page {page}/{pages}", {
            page: page.page,
            pages: page.pageCount,
          })
        : "";
    resultCount.textContent =
      t(
        filtered.length === 1
          ? "{count} repository · {scored} scored"
          : "{count} repositories · {scored} scored",
        { count: filtered.length, scored: filteredScored }
      ) +
      (current.q ? t(" matching “{query}”", { query: current.q }) : "") +
      pageLabel;
    paginationInfo.textContent = page.total
      ? t("{first}–{last} of {total}", {
          first,
          last,
          total: page.total,
        })
      : t("0 repositories");
    prevButton.disabled = page.page <= 1;
    nextButton.disabled = page.page >= page.pageCount;

    if (filtered.length === 0) {
      tbody.replaceChildren(
        el(
          "tr",
          {},
          el(
            "td",
            { colspan: "9" },
            emptyBlock({
              label: t("No matches"),
              title: t("No repositories match these filters."),
              body: t(
                "Try a shorter search term or choose a different language."
              ),
            })
          )
        )
      );
      cardList.replaceChildren(
        el(
          "li",
          { class: "rank-card" },
          emptyBlock({
            label: t("No matches"),
            title: t("No repositories match these filters."),
            body: t(
              "Try a shorter search term or choose a different language."
            ),
          })
        )
      );
    }

    updateCompareUI();
  }

  function onSort(key) {
    if (current.sort === key) current.dir = current.dir === "asc" ? "desc" : "asc";
    else {
      current.sort = key;
      current.dir = key === "name" ? "asc" : "desc";
    }
    current.page = 1;
    syncHash(true);
    renderHeader(key);
    renderRows();
    mobileSort.value = `${current.sort}:${current.dir}`;
  }

  prevButton.addEventListener("click", () => {
    current.page = Math.max(1, current.page - 1);
    syncHash(true);
    renderRows();
    listSection.scrollIntoView({ block: "start" });
  });
  nextButton.addEventListener("click", () => {
    current.page += 1;
    syncHash(true);
    renderRows();
    listSection.scrollIntoView({ block: "start" });
  });

  searchInput.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      if (signal?.aborted) return;
      current.q = searchInput.value;
      current.page = 1;
      syncHash(false);
      renderRows();
    }, 120);
  });
  signal?.addEventListener(
    "abort",
    () => window.clearTimeout(searchTimer),
    { once: true }
  );

  languageSelect.addEventListener("change", () => {
    current.lang = languageSelect.value;
    current.page = 1;
    syncHash(false);
    renderRows();
  });

  mobileSort.addEventListener("change", () => {
    const [key, dir] = mobileSort.value.split(":");
    current.sort = key;
    current.dir = dir;
    current.page = 1;
    syncHash(true);
    renderHeader();
    renderRows();
  });

  clearButton.addEventListener("click", () => {
    selected.clear();
    updateCompareUI();
  });

  let compare = null;
  compareButton.addEventListener("click", () => {
    if (selected.size !== 2) return;
    if (compare) compare.dialog.remove();
    compare = compareDialog(selected, category, bundle);
    root.append(compare.dialog);
    compare.open();
  });

  let comparison;
  if (bundle.previousError) {
    comparison = t(
      "The earlier snapshot could not be read, so star changes are unavailable."
    );
  } else if (bundle.previousDate) {
    comparison = t("Star changes compare {previous} with {current}.", {
      previous: localizedDate(bundle.previousDate),
      current: localizedDate(bundle.date),
    });
  } else {
    comparison = t("No earlier snapshot is available yet.");
  }

  const head = el(
    "header",
    { class: "page-head" },
    el(
      "div",
      { class: "masthead-top" },
      categoryTabs("rankings", category),
      el("span", {
        class: "snapshot-line",
        text:
          t("Snapshot {date}", { date: localizedDate(bundle.date) }) +
          (gapDays !== null
            ? t(" · deltas over {days} day(s)", { days: gapDays })
            : bundle.previousError
              ? t(" · earlier snapshot unavailable")
              : t(" · no earlier snapshot")),
      })
    ),
    el("p", {
      class: "eyebrow",
      text: t("Rankings · {category}", { category: categoryLabel(category) }),
    }),
    el(
      "h1",
      { class: "page-title" },
      t("All {count} repositories", { count: rows.length })
    ),
    el("p", {
      class: "page-lede",
      text: t(
        "Heat is the default order. {comparison} {scored} of {total} repositories are scored.",
        {
          comparison,
          scored: scoredCount,
          total: rows.length,
        }
      ),
    })
  );

  const notices = [];
  if (bundle.previousError) {
    notices.push(
      notice(
        el("strong", { text: t("Earlier snapshot unavailable. ") }),
        t("Star changes are hidden; the latest snapshot is still shown.")
      )
    );
  }
  if (heatMismatch) {
    notices.push(
      notice(
        el("strong", { text: t("Scores and snapshot differ. ") }),
        t(
          "Heat is from {scoreDate} while this snapshot is from {snapshotDate}. Unavailable scores are shown as missing.",
          {
            scoreDate: localizedDate(heatMismatch),
            snapshotDate: localizedDate(bundle.date),
          }
        )
      )
    );
  }
  if (ageDays > 2) {
    notices.push(
      notice(
        el("strong", { text: t("Snapshot is stale. ") }),
        t("The newest file is {age}; the daily update may have stalled.", {
          age: localizedAge(ageDays),
        })
      )
    );
  }

  root.replaceChildren(
    head,
    ...notices,
    toolbar,
    listSection,
    pagination,
    compareTraySlot
  );
  compareTraySlot.append(compareTray);

  const onVoteChange = () => renderRows();
  document.addEventListener(VOTE_CHANGE_EVENT, onVoteChange);
  signal?.addEventListener(
    "abort",
    () => document.removeEventListener(VOTE_CHANGE_EVENT, onVoteChange),
    { once: true }
  );

  renderHeader();
  renderRows();
}
