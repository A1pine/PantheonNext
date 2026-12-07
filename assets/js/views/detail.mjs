import { buildRankingsHash, buildRepoHash } from "../router.mjs";
import {
  attachDeltas,
  buildRepoSeries,
  mergeCategoryRows,
  normalizeKey,
  rankRows,
} from "../metrics.mjs";
import {
  daysBetweenKeys,
  formatAgeDays,
  formatCompact,
  formatCount,
  formatDateKey,
  formatDateTimeUtc,
  formatRelative,
  formatScore,
  formatSigned,
  todayKey,
} from "../format.mjs";
import { compositionBar, trendFigure } from "../charts.mjs";
import { VOTE_CHANGE_EVENT, voteMatches, voteStore } from "../vote.mjs";
import {
  deltaSpan,
  detailSkeleton,
  el,
  emptyBlock,
  iconExternal,
  languageCell,
  notice,
  sectionHead,
  setDocumentTitle,
  setSnapshotChip,
} from "../ui.mjs";

const METRIC_DEFINITIONS = [
  ["Stars", "stars"],
  ["Forks", "forks"],
  ["Watchers", "watching"],
  ["Open issues", "openIssues"],
  ["Closed issues", "closedIssues"],
  ["Open pull requests", "openPrs"],
  ["Closed pull requests", "closedPrs"],
  ["Mentionable users", "contributors"],
  ["Commits", "commits"],
];

const ACTIVITY_DEFINITIONS = [
  ["Last commit", "commit"],
  ["Open pull request", "openPr"],
  ["Closed pull request", "closedPr"],
  ["Open issue", "openIssue"],
  ["Closed issue", "closedIssue"],
  ["Last fork", "fork"],
];

const ACTIVITY_WINDOW_LABELS = [
  "Last commit",
  "Last open issue",
  "Last closed issue",
  "Last open PR",
  "Last closed PR",
  "Last fork",
];

function categoryLabel(category) {
  return category === "general" ? "General" : "Science";
}

export function skeleton() {
  return detailSkeleton();
}

function backLink(category) {
  return el(
    "a",
    { class: "back-link", href: buildRankingsHash(category) },
    "← All projects"
  );
}

function pickBar(category, row, signal) {
  const copy = el(
    "div",
    { class: "pick-copy" },
    el("p", { class: "pick-eyebrow", text: "Today's pick" }),
    el("p", {
      class: "pick-text",
      text: "One private pick per local day, stored only in this browser. It does not affect heat or rankings.",
    })
  );
  const actions = el("div", { class: "pick-actions" });
  const status = el("span", { class: "pick-status", "aria-live": "polite" });
  const bar = el("div", { class: "pick-bar" });

  function draw() {
    const vote = voteStore.getToday();
    const isSelf = voteMatches(vote, category, row.name);
    actions.replaceChildren();
    status.textContent = "";

    if (isSelf) {
      actions.append(
        el(
          "button",
          {
            class: "button pick-button is-picked",
            type: "button",
            disabled: true,
            "aria-pressed": "true",
          },
          "✓ Your pick today"
        )
      );
      status.textContent = "Saved for today.";
    } else if (vote) {
      const [owner, ...rest] = vote.repo.split("/");
      const name = rest.join("/") || vote.repo;
      actions.append(
        el(
          "button",
          { class: "button pick-button", type: "button", disabled: true },
          "Already picked today"
        ),
        el(
          "a",
          {
            class: "pick-link",
            href: buildRepoHash(vote.category, owner, name),
          },
          "See today's pick →"
        )
      );
    } else {
      actions.append(
        el(
          "button",
          {
            class: "button button-primary pick-button",
            type: "button",
            onClick: async () => {
              const result = await voteStore.vote(category, row.name);
              if (!result.ok && result.reason === "storage-unavailable") {
                status.textContent =
                  "This browser blocks local storage, so the pick cannot be saved.";
                return;
              }
              draw();
            },
          },
          "Make today's pick"
        )
      );
    }

    bar.replaceChildren(copy, el("div", { class: "pick-side" }, actions, status));
  }

  const onVoteChange = () => draw();
  document.addEventListener(VOTE_CHANGE_EVENT, onVoteChange);
  signal?.addEventListener(
    "abort",
    () => document.removeEventListener(VOTE_CHANGE_EVENT, onVoteChange),
    { once: true }
  );

  draw();
  return bar;
}

function metricCard(definition, row, previousDate) {
  const [label, field] = definition;
  const value = row.metrics[field];
  const delta = row.delta?.[field];
  const deltaElement =
    typeof delta === "number" && previousDate
      ? el(
          "div",
          { class: "metric-delta" },
          deltaSpan(delta),
          el("span", { class: "muted", text: ` vs ${formatDateKey(previousDate)}` })
        )
      : null;

  return el(
    "div",
    { class: "metric" },
    el("div", {
      class: "metric-value",
      text: value === null || value === undefined ? "—" : formatCount(value),
    }),
    el("div", { class: "metric-label", text: label }),
    deltaElement
  );
}

function activityList(row) {
  const list = el("ul", { class: "activity-list" });
  for (const [label, field] of ACTIVITY_DEFINITIONS) {
    const value = row.lastActivity[field];
    const time = value
      ? el(
          "time",
          { datetime: value, title: formatDateTimeUtc(value) },
          formatRelative(value)
        )
      : "—";
    list.append(
      el(
        "li",
        { class: "activity-item" },
        el("span", { class: "activity-label", text: label }),
        el("span", { class: "activity-time" }, time)
      )
    );
  }
  return list;
}

function compositionSection(row) {
  const score = row.history?.score_components;
  if (!score) {
    return emptyBlock({
      label: "Breakdown unavailable",
      title: "The score components are missing for this snapshot",
      body: "The heat summary may exist without a score-history row for the same date.",
    });
  }

  const timeAverage = score.time_activity?.average_score;
  const timeSubScores = score.time_activity?.sub_scores || [];
  const penalty = row.heat?.agePenalty ?? row.history?.age_penalty;

  const list = el(
    "ul",
    { class: "composition" },
    compositionBar("Time activity", timeAverage, {
      meta: `${formatScore(timeAverage)} · weight 40%`,
    }),
    compositionBar("Developer activity", score.developer_activity_score, {
      meta: `${formatScore(score.developer_activity_score)} · weight 30%`,
    }),
    compositionBar("Community activity", score.community_activity_score, {
      meta: `${formatScore(score.community_activity_score)} · weight 30%`,
    }),
    compositionBar("Raw weighted total", score.raw_weighted_total, {
      meta: formatScore(score.raw_weighted_total),
    }),
    compositionBar(
      "After age factor",
      score.base_total_after_age_penalty,
      { meta: formatScore(score.base_total_after_age_penalty) }
    ),
    compositionBar("Age factor", (penalty ?? 1) * 100, {
      meta: penalty === null || penalty === undefined ? "—" : `×${penalty.toFixed(2)}`,
    })
  );

  const windowRows = timeSubScores.map((value, index) =>
    el(
      "tr",
      {},
      el("td", { text: ACTIVITY_WINDOW_LABELS[index] || `Window ${index + 1}` }),
      el("td", { text: formatScore(value) })
    )
  );

  return el(
    "div",
    {},
    list,
    timeSubScores.length
      ? el(
          "details",
          { class: "trend-data" },
          el("summary", { text: "Activity windows" }),
          el(
            "table",
            {},
            el(
              "thead",
              {},
              el("tr", {}, el("th", { text: "Window" }), el("th", { text: "Score" }))
            ),
            el("tbody", {}, ...windowRows)
          )
        )
      : null
  );
}

function incrementsSection(row, previousError) {
  const increments = row.history?.increment_data;
  const windows = ["inc_1d", "inc_3d", "inc_7d"];

  if (previousError) {
    return emptyBlock({
      label: "History unavailable",
      title: "The earlier snapshot could not be read",
      body: "Recorded increments are hidden until the earlier snapshot is readable again.",
    });
  }

  if (!increments) {
    return emptyBlock({
      label: "History unavailable",
      title: "No score-history row for this snapshot",
      body: "The heat summary can exist without a matching history row. Increments and component details stay unavailable until score.py writes one for this date.",
    });
  }

  const hasAnyValue = windows.some((window) =>
    Object.values(increments[window] || {}).some((value) => value !== null)
  );
  if (!hasAnyValue) {
    return emptyBlock({
      label: "No comparable windows",
      title: "No increments were recorded",
      body: "The history row exists, but no earlier snapshot matched the required 1-, 3- or 7-day offsets. Gaps in the snapshot history also produce this state.",
    });
  }

  const fields = [
    ["Stars", "stars"],
    ["Forks", "forks"],
    ["Commits", "commits"],
    ["Closed PRs", "closed_prs"],
    ["Closed issues", "closed_issues"],
  ];

  return el(
    "table",
    { class: "increment-table" },
    el(
      "thead",
      {},
      el(
        "tr",
        {},
        el("th", { text: "Metric" }),
        el("th", { text: "1 day" }),
        el("th", { text: "3 days" }),
        el("th", { text: "7 days" })
      )
    ),
    el(
      "tbody",
      {},
      ...fields.map(([label, field]) =>
        el(
          "tr",
          {},
          el("td", { text: label }),
          ...["inc_1d", "inc_3d", "inc_7d"].map((window) =>
            el("td", {
              text:
                increments[window]?.[field] === null ||
                increments[window]?.[field] === undefined
                  ? "—"
                  : formatSigned(increments[window][field]),
            })
          )
        )
      )
    )
  );
}

export async function render(root, { category, owner, name, client, signal }) {
  const bundle = await client.bundle(category, {
    signal,
    withPrevious: true,
    withHistory: true,
    withSeries: true,
  });
  const rows = rankRows(
    attachDeltas(
      mergeCategoryRows(bundle.snapshot, bundle.heatRows, bundle.historyRows),
      bundle.previousRows
    )
  );
  const key = normalizeKey(`${owner}/${name}`);
  const row = rows.find((candidate) => candidate.key === key);

  setSnapshotChip(bundle.date);
  setDocumentTitle(`${owner}/${name}`);

  const back = backLink(category);

  if (!row) {
    root.replaceChildren(
      back,
      el(
        "section",
        { class: "error-block", role: "alert" },
        el("p", { class: "eyebrow", text: `${categoryLabel(category)} · repository` }),
        el("h2", {}, `${owner}/${name}`),
        el("p", {
          text: "This repository is not present in the latest snapshot. It may have been removed from the watchlist or the snapshot may not include it yet.",
        }),
        el("div", { class: "error-actions" },
          el("a", { class: "button", href: buildRankingsHash(category) }, "Back to rankings")
        )
      )
    );
    return;
  }

  const ageDays = Math.max(0, daysBetweenKeys(bundle.date, todayKey()) ?? 0);
  const createdDate = row.createdAt
    ? formatDateKey(row.createdAt.slice(0, 10).replace(/-/g, ""))
    : "—";
  const agePenalty = row.heat?.agePenalty ?? row.history?.age_penalty;
  const periods = [
    ["1-day", row.heat?.oneDay],
    ["3-day", row.heat?.threeDay],
    ["7-day", row.heat?.sevenDay],
  ];
  const trendPoints = buildRepoSeries(bundle.series, row.key, "stars");
  const trend = trendFigure(trendPoints, {
    label: `Stars · ${row.name}`,
  });
  const heatMismatch =
    bundle.heatDate && bundle.heatDate !== bundle.date ? bundle.heatDate : null;

  const notices = [];
  if (ageDays > 2) {
    notices.push(
      notice(
        el("strong", { text: "Snapshot is stale. " }),
        `The newest file is ${formatAgeDays(ageDays)}; the daily update may have stalled.`
      )
    );
  }
  if (bundle.previousError) {
    notices.push(
      notice(
        el("strong", { text: "Earlier snapshot unavailable. " }),
        "Changes since the previous snapshot are hidden; the current metrics and heat remain visible."
      )
    );
  }
  if (heatMismatch) {
    notices.push(
      notice(
        el("strong", { text: "Scores and snapshot differ. " }),
        `Heat is from ${formatDateKey(heatMismatch)} while this snapshot is from ${formatDateKey(
          bundle.date
        )}. Unavailable scores are shown as missing.`
      )
    );
  }

  const head = el(
    "header",
    { class: "detail-head" },
    el("p", { class: "eyebrow", text: `${categoryLabel(category)} · repository` }),
    el(
      "h1",
      { class: "detail-title" },
      el("span", { class: "owner" }, `${owner} / `),
      el("span", {}, name)
    ),
    el(
      "div",
      { class: "detail-meta" },
      languageCell(row),
      el("span", { class: "mono", text: `Created ${createdDate}` }),
      el("span", {
        class: "mono",
        text:
          row.heatRank === null
            ? "Not scored"
            : `Heat rank #${row.heatRank} of ${
                rows.filter((candidate) => candidate.heatRank !== null).length
              }`,
      }),
      el("span", {
        class: "mono",
        text: agePenalty === null || agePenalty === undefined
          ? "Age factor —"
          : `Age factor ×${agePenalty.toFixed(2)}`,
      }),
      el(
        "a",
        {
          class: "github-action",
          href: row.url || `https://github.com/${row.name}`,
          target: "_blank",
          rel: "noopener noreferrer",
        },
        "View on GitHub",
        iconExternal()
      )
    ),
    el("p", {
      class: "snapshot-line",
      text: `Snapshot ${formatDateKey(bundle.date)} · ${formatAgeDays(ageDays)}`,
    })
  );

  const heatBlock = el(
    "div",
    { class: "detail-section" },
    el(
      "div",
      { class: "heat-score" },
      el("span", {
        class: "heat-score-value",
        text: formatScore(row.heat?.total),
      }),
      el(
        "span",
        { class: "heat-score-label" },
        "Total heat / 100",
        row.heatRank === null ? null : ` · rank #${row.heatRank}`
      )
    ),
    el(
      "div",
      { class: "period-grid" },
      ...periods.map(([label, value]) =>
        el(
          "div",
          {},
          el("div", { class: "period-value", text: formatScore(value) }),
          el("div", { class: "period-label", text: label })
        )
      )
    ),
    el("p", {
      class: "panel-foot",
      text:
        row.heat?.total === null || row.heat?.total === undefined
          ? "No heat score exists for this snapshot, so period values and the fallback are unavailable."
          : "Period scores use recorded 1-, 3- and 7-day increments where a matching snapshot exists; otherwise they use 50% of the age-adjusted base score.",
    })
  );

  const metrics = el(
    "div",
    { class: "metric-grid" },
    ...METRIC_DEFINITIONS.map((definition) =>
      metricCard(definition, row, bundle.previousDate)
    )
  );

  const left = el(
    "div",
    {},
    heatBlock,
    el(
      "section",
      { class: "detail-section" },
      sectionHead(
        "Observed metrics",
        bundle.previousDate
          ? `Changes since ${formatDateKey(bundle.previousDate)}`
          : bundle.previousError
            ? "History unavailable"
            : "No earlier snapshot"
      ),
      metrics
    ),
    el(
      "section",
      { class: "detail-section" },
      sectionHead(
        "Stars over time",
        trend
          ? `${trendPoints.length} snapshots`
          : bundle.previousError
            ? "History unavailable"
            : "First snapshot"
      ),
      trend ||
        emptyBlock(
          bundle.previousError
            ? {
                label: "History unavailable",
                title: "The earlier snapshot could not be read",
                body: "No line is drawn from one point. The chart returns when earlier snapshots are readable again.",
              }
            : {
                label: "Building history",
                title: "The trend starts with the next snapshot",
                body: "Each daily file adds one point to this repository's star history.",
              }
        )
    )
  );

  const right = el(
    "div",
    {},
    el(
      "section",
      { class: "detail-section" },
      sectionHead("Score composition", "Before heat blending"),
      compositionSection(row),
      el(
        "p",
        { class: "panel-foot" },
        el("a", { href: "#/method" }, "How the heat index works →")
      )
    ),
    el(
      "section",
      { class: "detail-section" },
      sectionHead("Recorded increments", "From the current score calculation"),
      incrementsSection(row, bundle.previousError)
    ),
    el(
      "section",
      { class: "detail-section" },
      sectionHead("Activity", "Latest events in the snapshot"),
      activityList(row)
    )
  );

  root.replaceChildren(
    back,
    head,
    pickBar(category, row, signal),
    ...notices,
    el("div", { class: "detail-grid" }, left, right)
  );
}
