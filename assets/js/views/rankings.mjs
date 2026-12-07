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
  formatAgeDays,
  formatCompact,
  formatDateKey,
  formatRelative,
  formatScore,
  formatSigned,
  todayKey,
} from "../format.mjs";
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

function categoryLabel(category) {
  return category === "general" ? "General" : "Science";
}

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
    "aria-label": `Compare ${row.name}`,
  });
  input.addEventListener("change", () => onToggle(row, input));
  return el(
    "span",
    { class: "compare-check" },
    input,
    el("label", {
      class: visibleLabel ? "compare-caption" : "visually-hidden",
      for: id,
      text: visibleLabel ? "Compare" : `Compare ${row.name}`,
    })
  );
}

function pickMark(row, category, todayVote) {
  return voteMatches(todayVote, category, row.name)
    ? el("span", { class: "pick-mark", text: "Your pick" })
    : null;
}

function tableRow(row, { category, selected, onToggle, previousDate, previousError, todayVote }) {
  const deltaTitle = row.inPrevious
    ? `Since ${formatDateKey(previousDate)}`
    : previousError
      ? "The earlier snapshot could not be read"
      : previousDate
        ? "Not present in the earlier snapshot"
        : "No earlier snapshot";
  const rank = row.heatRank === null ? "—" : String(row.heatRank).padStart(2, "0");
  const lastCommit = row.lastActivity.commit ? (
    el(
      "time",
      {
        datetime: row.lastActivity.commit,
        title: row.lastActivity.commit,
      },
      formatRelative(row.lastActivity.commit)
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
    ? `Since ${formatDateKey(previousDate)}`
    : previousError
      ? "The earlier snapshot could not be read"
      : previousDate
        ? "Not present in the earlier snapshot"
        : "No earlier snapshot";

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
            ? "Not scored"
            : `Heat #${String(row.heatRank).padStart(2, "0")}`,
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
      el("span", {}, el("strong", { text: formatCompact(row.metrics.stars) }), "Stars"),
      el(
        "span",
        { title: deltaTitle },
        el("strong", { text: formatSigned(row.delta?.stars ?? null) }),
        "Δ stars"
      ),
      el("span", {}, el("strong", { text: formatCompact(row.metrics.forks) }), "Forks")
    ),
    el(
      "div",
      { class: "rank-card-foot" },
      el(
        "span",
        { class: "rank-card-foot-meta" },
        languageCell(row),
        row.lastActivity.commit
          ? ` · ${formatRelative(row.lastActivity.commit)}`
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
    leads.push(`${label} by ${formatter(Math.abs(aValue - bValue))}`);
    groups.set(winner.name, leads);
  }
  const parts = [...groups.entries()].map(
    ([name, leads]) => `${name} leads ${leads.join(", ")}`
  );
  let summary;
  if (comparable === 0) {
    summary = "No shared numeric metrics are available to compare.";
  } else if (parts.length === 0) {
    summary = "The two projects are tied on the available headline metrics.";
  } else {
    summary = `${parts.join(". ")}.`;
  }
  return el("p", { class: "compare-summary" }, summary);
}

function compareDialog(selected, category, context) {
  const dialog = el("dialog", { "aria-label": "Compare repositories" });
  const body = el("div", { class: "dialog-body" });
  function closeDialog() {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }
  const close = el(
    "button",
    { class: "button button-quiet", type: "button" },
    "Close"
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
      ["Heat", formatScore(row.heat?.total)],
      ["1-day heat", formatScore(row.heat?.oneDay)],
      ["3-day heat", formatScore(row.heat?.threeDay)],
      ["7-day heat", formatScore(row.heat?.sevenDay)],
      ["Stars", formatCompact(row.metrics.stars)],
      ["Star change", formatSigned(row.delta?.stars ?? null)],
      ["Forks", formatCompact(row.metrics.forks)],
      ["Mentionable users", formatCompact(row.metrics.contributors)],
      ["Created", row.createdAt ? formatDateKey(row.createdAt.slice(0, 10).replace(/-/g, "")) : "—"],
      [
        "Last commit",
        row.lastActivity.commit
          ? formatRelative(row.lastActivity.commit)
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
        "View on GitHub ↗"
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
    baselineNote =
      "The earlier snapshot could not be read, so star changes are unavailable. Period heat values are shown as stored by the scoring run.";
  } else if (!context.previousDate) {
    baselineNote =
      "There is no earlier snapshot for star changes. Period heat values are shown as stored; equal 1-, 3- and 7-day values can reflect a missing baseline.";
  } else {
    baselineNote = `Star changes compare ${formatDateKey(
      context.previousDate
    )} with ${formatDateKey(context.date)}. Period heat values are shown as stored by the scoring run.`;
  }
  if (context.heatDate && context.heatDate !== context.date) {
    baselineNote += ` Heat is from ${formatDateKey(
      context.heatDate
    )}, which differs from the snapshot date.`;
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
      el("h2", { class: "dialog-title", text: "Compare projects" }),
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
  setDocumentTitle(`Rankings · ${categoryLabel(category)}`);

  const searchInput = el("input", {
    class: "text-input",
    type: "search",
    value: current.q,
    placeholder: "Search owner or repository",
    "aria-label": "Search repositories",
    autocomplete: "off",
    spellcheck: "false",
  });
  const languageSelect = el(
    "select",
    { class: "select-input", "aria-label": "Filter by language" },
    el("option", { value: "", text: "All languages" }),
    ...languageCounts(rows).map((entry) =>
      el("option", {
        value: entry.language,
        text: `${entry.language} (${entry.count})`,
        selected: entry.language === current.lang,
      })
    )
  );
  if (current.lang && !languageCounts(rows).some((entry) => entry.language === current.lang)) {
    languageSelect.append(
      el("option", { value: current.lang, text: `${current.lang} (0)`, selected: true })
    );
  }

  const resultCount = el("p", { class: "result-count", "aria-live": "polite" });
  const tbody = el("tbody");
  const cardList = el("ol", { class: "rank-cards" });
  const paginationInfo = el("span", { class: "pagination-info" });
  const prevButton = el(
    "button",
    { class: "button", type: "button" },
    "← Previous"
  );
  const nextButton = el("button", { class: "button", type: "button" }, "Next →");
  const compareTray = el("div", { class: "compare-tray", hidden: true });
  const compareTrayText = el("p", { class: "compare-tray-text" });
  const compareButton = el(
    "button",
    { class: "button button-primary", type: "button", disabled: true },
    "Compare"
  );
  const clearButton = el(
    "button",
    { class: "button button-quiet", type: "button" },
    "Clear"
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
    el("caption", { class: "visually-hidden", text: "Repositories in the current snapshot" }),
    thead,
    tbody
  );

  const mobileSort = el(
    "select",
    { class: "select-input mobile-sort", "aria-label": "Sort repositories" },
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
        text: label,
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
    { class: "rankings-list", "aria-label": "Repository rankings" },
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
      compareTrayText.replaceChildren(
        el("span", { class: "mono", text: "1" }),
        " selected · choose one more"
      );
    } else {
      compareTrayText.replaceChildren(
        el("span", { class: "mono", text: "2" }),
        " selected · ready to compare"
      );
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
        el("th", { scope: "col", class: "compare-check-cell" }, "Compare"),
        el("th", { scope: "col", class: "rank-cell num" }, "Heat rank"),
        sortHeader("name", "Project", current, onSort),
        plainHeader("Language"),
        sortHeader("heat", "Heat", current, onSort, "num"),
        sortHeader("deltaStars", "Δ stars", current, onSort, "num"),
        sortHeader("stars", "Stars", current, onSort, "num"),
        sortHeader("forks", "Forks", current, onSort, "num"),
        sortHeader("lastCommit", "Last commit", current, onSort, "num")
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
      page.pageCount > 1 ? ` · page ${page.page}/${page.pageCount}` : "";
    resultCount.textContent = `${filtered.length} ${
      filtered.length === 1 ? "repository" : "repositories"
    }${current.q ? ` matching “${current.q}”` : ""} · ${filteredScored} scored${pageLabel}`;
    paginationInfo.textContent = page.total
      ? `${first}–${last} of ${page.total}`
      : "0 repositories";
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
              label: "No matches",
              title: "No repositories match these filters.",
              body: "Try a shorter search term or choose a different language.",
            })
          )
        )
      );
      cardList.replaceChildren(
        el(
          "li",
          { class: "rank-card" },
          emptyBlock({
            label: "No matches",
            title: "No repositories match these filters.",
            body: "Try a shorter search term or choose a different language.",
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
    comparison =
      "The earlier snapshot could not be read, so star changes are unavailable.";
  } else if (bundle.previousDate) {
    comparison = `Star changes compare ${formatDateKey(
      bundle.previousDate
    )} with ${formatDateKey(bundle.date)}.`;
  } else {
    comparison = "No earlier snapshot is available yet.";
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
        text: `Snapshot ${formatDateKey(bundle.date)}${
          gapDays !== null
            ? ` · deltas over ${gapDays} ${gapDays === 1 ? "day" : "days"}`
            : bundle.previousError
              ? " · earlier snapshot unavailable"
              : " · no earlier snapshot"
        }`,
      })
    ),
    el("p", { class: "eyebrow", text: `Rankings · ${categoryLabel(category)}` }),
    el(
      "h1",
      { class: "page-title" },
      "All ",
      el("em", { text: String(rows.length) }),
      " repositories"
    ),
    el("p", {
      class: "page-lede",
      text: `Heat is the default order. ${comparison} ${scoredCount} of ${rows.length} repositories are scored.`,
    })
  );

  const notices = [];
  if (bundle.previousError) {
    notices.push(
      notice(
        el("strong", { text: "Earlier snapshot unavailable. " }),
        "Star changes are hidden; the latest snapshot is still shown."
      )
    );
  }
  if (heatMismatch) {
    notices.push(
      notice(
        el("strong", { text: "Scores and snapshot differ. " }),
        `Heat is from ${formatDateKey(
          heatMismatch
        )} while this snapshot is from ${formatDateKey(
          bundle.date
        )}. Unavailable scores are shown as missing.`
      )
    );
  }
  if (ageDays > 2) {
    notices.push(
      notice(
        el("strong", { text: "Snapshot is stale. " }),
        `The newest file is ${formatAgeDays(ageDays)}; the daily update may have stalled.`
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
