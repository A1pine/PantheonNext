import {
  buildRankingsHash,
} from "../router.mjs";
import {
  attachDeltas,
  buildCategoryTrend,
  buildMovers,
  buildRepoSeries,
  languageCounts,
  mergeCategoryRows,
  rankRows,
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
import { renderRankBars, sparklineSVG, trendFigure } from "../charts.mjs";
import { VOTE_CHANGE_EVENT, voteMatches, voteStore } from "../vote.mjs";
import {
  categoryTabs,
  el,
  emptyBlock,
  notice,
  overviewSkeleton,
  repoLink,
  repoTextLink,
  sectionHead,
  setDocumentTitle,
  setSnapshotChip,
} from "../ui.mjs";

function categoryLabel(category) {
  return category === "general" ? "General" : "Science";
}

export function skeleton() {
  return overviewSkeleton();
}

function signalCell(label, value, meta) {
  return el(
    "div",
    { class: "signal" },
    el("p", { class: "signal-label", text: label }),
    el("p", { class: "signal-value" }, ...value),
    meta ? el("p", { class: "signal-meta" }, ...meta) : null
  );
}

function moverList(rows, bundle, category) {
  const list = el("ul", { class: "mover-list" });

  for (const row of rows) {
    const series = buildRepoSeries(bundle.series, row.key, "stars");
    const spark = sparklineSVG(
      series.map((point) => point.value),
      { title: `${row.name} stars across ${series.length} snapshots` }
    );
    list.append(
      el(
        "li",
        { class: "mover" },
        el("span", { class: "mover-delta", text: formatSigned(row.delta.stars) }),
        el(
          "div",
          { class: "mover-body" },
          el(
            "a",
            {
              class: "mover-name",
              href: `#/repo/${category}/${encodeURIComponent(
                String(row.name).split("/")[0] || ""
              )}/${encodeURIComponent(
                String(row.name).split("/").slice(1).join("/") || row.name
              )}`,
              title: row.name,
            },
            row.name
          ),
          el("span", {
            class: "mover-meta",
            text: `${formatCompact(row.metrics.stars)} stars · ${row.language}`,
          })
        ),
        spark
      )
    );
  }

  return list;
}

function recentList(rows, category) {
  const list = el("ul", { class: "recent-list" });
  for (const row of rows) {
    list.append(
      el(
        "li",
        { class: "recent-item" },
        repoTextLink(row, category),
        el(
          "time",
          {
            class: "recent-date",
            datetime: row.createdAt,
            title: row.createdAt,
          },
          formatRelative(row.createdAt)
        )
      )
    );
  }
  return list;
}

export async function render(root, { category, client, signal }) {
  const bundle = await client.bundle(category, {
    signal,
    withPrevious: true,
    withSeries: true,
  });

  const rows = rankRows(
    attachDeltas(
      mergeCategoryRows(bundle.snapshot, bundle.heatRows, bundle.historyRows),
      bundle.previousRows
    )
  );
  const scored = rows.filter(
    (row) => typeof row.heat?.total === "number"
  );
  const leader = scored[0] || null;
  const movers = buildMovers(rows, 6);
  const languageTotal = languageCounts(rows).length;
  const starTotal = rows.reduce(
    (sum, row) =>
      sum + (Number.isFinite(row.metrics.stars) ? row.metrics.stars : 0),
    0
  );
  const ageDays = Math.max(
    0,
    daysBetweenKeys(bundle.date, todayKey()) ?? 0
  );
  const gapDays = bundle.previousDate
    ? daysBetweenKeys(bundle.previousDate, bundle.date)
    : null;
  const heatMismatch =
    bundle.heatDate && bundle.heatDate !== bundle.date
      ? bundle.heatDate
      : null;
  const recent = [...rows]
    .filter((row) => row.createdAt && !Number.isNaN(Date.parse(row.createdAt)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5);
  const trendPoints = buildCategoryTrend(bundle.series, "stars");
  const trend = trendFigure(trendPoints, {
    label: `Total stars · ${categoryLabel(category)}`,
  });
  const pickNoteSlot = el("div", { class: "pick-note-slot" });
  function drawPickNote() {
    const todayVote = voteStore.getToday();
    const pickedRow = todayVote
      ? rows.find((row) => voteMatches(todayVote, category, row.name))
      : null;
    pickNoteSlot.replaceChildren(
      ...(pickedRow
        ? [
            el(
              "p",
              { class: "pick-note" },
              "Your pick today · ",
              repoLink(pickedRow, category, "pick-note-link"),
              " →"
            ),
          ]
        : [])
    );
  }

  setSnapshotChip(bundle.date);
  setDocumentTitle(`Overview · ${categoryLabel(category)}`);

  const masthead = el(
    "section",
    { class: "masthead" },
    el(
      "div",
      { class: "masthead-top" },
      categoryTabs("overview", category),
      el("span", {
        class: "snapshot-line",
        text: `${formatDateKey(bundle.date)} · ${formatAgeDays(ageDays)}`,
      })
    ),
    el("h1", { class: "display" }, "The research heat index."),
    el(
      "p",
      { class: "lede" },
      `Tracking ${rows.length} repositories in ${categoryLabel(
        category
      )}. Heat blends recent activity, momentum and repository age; it is comparative, not a quality score. `
    ),
    el(
      "div",
      { class: "signals" },
      signalCell(
        "Heat leader",
        leader
          ? [
              repoLink(leader, category, "signal-repo"),
              el("span", {
                class: "mono",
                text: formatScore(leader.heat.total),
              }),
            ]
          : [el("span", { class: "muted", text: "Not scored yet" })],
        leader
          ? [`Total heat · 0–100 · ${scored.length} repositories scored`]
          : ["The latest snapshot has no score rows."]
      ),
      signalCell(
        "Largest star gain",
        movers.items.length
          ? [
              repoLink(movers.items[0], category, "signal-repo"),
              el("span", {
                class: "mono",
                text: formatSigned(movers.items[0].delta.stars),
              }),
            ]
          : [
              el("span", {
                class: "muted",
                text: bundle.previousDate ? "No positive gains" : "Awaiting baseline",
              }),
            ],
        bundle.previousDate
          ? [
              `Since ${formatDateKey(bundle.previousDate)}`,
              gapDays === 1 ? " · 1 day" : ` · ${gapDays} days`,
              ` · ${movers.comparableCount} of ${movers.totalCount} comparable`,
            ]
          : bundle.previousError
            ? ["The earlier snapshot could not be read; deltas are unavailable."]
            : ["This is the first snapshot. Deltas appear after the next daily run."]
      ),
      signalCell(
        "Snapshot",
        [el("span", { text: formatDateKey(bundle.date) })],
        [
          `${formatAgeDays(ageDays)} · ${scored.length} of ${rows.length} scored`,
        ]
      )
    )
  );

  const kpis = el(
    "div",
    { class: "kpi-strip" },
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: String(rows.length) }),
      el("p", { class: "kpi-label", text: "Repositories" })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: String(scored.length) }),
      el("p", { class: "kpi-label", text: "Scored" })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: formatCompact(starTotal) }),
      el("p", { class: "kpi-label", text: "Total stars" })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: String(languageTotal) }),
      el("p", { class: "kpi-label", text: "Languages" })
    )
  );

  const notices = [];
  if (ageDays > 2) {
    notices.push(
      notice(
        el("strong", { text: "This snapshot is getting old. " }),
        `The newest file is ${formatAgeDays(
          ageDays
        )}; the daily update may have stalled.`
      )
    );
  }
  if (heatMismatch) {
    const scoresAreNewer = heatMismatch > bundle.date;
    notices.push(
      notice(
        el("strong", { text: "Scores and snapshot differ. " }),
        scoresAreNewer
          ? `Heat has been calculated for ${formatDateKey(
              heatMismatch
            )}, but the newest snapshot file is ${formatDateKey(
              bundle.date
            )}. Scores are withheld until the matching snapshot is available.`
          : `Heat was last calculated on ${formatDateKey(
              heatMismatch
            )}, while this snapshot is from ${formatDateKey(
              bundle.date
            )}. Unscored repositories are shown as such.`
      )
    );
  }

  const heatPanel = el(
    "section",
    { class: "panel", "aria-label": "Heat leaders" },
    sectionHead(
      "Heat leaders",
      scored.length
        ? `Top ${Math.min(12, scored.length)} of ${scored.length} scored`
        : "No scored repositories"
    ),
    scored.length
      ? renderRankBars(rows, { category, limit: 12 })
      : emptyBlock({
          label: "Scores unavailable",
          title: "No heat scores in this snapshot",
          body: "The ranking will populate when score.py has calculated heat for the same snapshot date.",
        }),
    el(
      "p",
      { class: "panel-foot" },
      el("a", { href: buildRankingsHash(category) }, "All rankings →")
    )
  );

  const moversPanel = el(
    "section",
    { class: "panel", "aria-label": "Star movers" },
    sectionHead(
      "Movers",
      bundle.previousDate
        ? `Stars since ${formatDateKey(bundle.previousDate)}`
        : bundle.previousError
          ? "History unavailable"
          : "No earlier snapshot"
    ),
    movers.items.length
      ? moverList(movers.items, bundle, category)
      : emptyBlock(
          bundle.previousDate
            ? {
                label: "No gains",
                title: `Nothing rose since ${formatDateKey(bundle.previousDate)}`,
                body: "Star totals were flat or lower across the comparable repositories.",
              }
            : bundle.previousError
              ? {
                  label: "History unavailable",
                  title: "The earlier snapshot could not be read",
                  body: "The latest snapshot is shown. Deltas and sparklines return when the data service recovers.",
                }
              : {
                  label: "First snapshot",
                  title: "Momentum starts with the next snapshot",
                  body: "The next daily run adds the first comparison.",
                }
        ),
    bundle.previousDate
      ? el(
          "p",
          { class: "panel-foot", text: `${movers.comparableCount} of ${movers.totalCount} repositories have an earlier snapshot.` }
        )
      : null
  );

  const pulsePanel = el(
    "section",
    { class: "panel", "aria-label": "Stars tracked over time" },
    sectionHead(
      "Stars tracked",
      trend
        ? `${trendPoints.length} snapshots sampled`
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
              body: "No line is drawn from a single point. The chart returns when earlier snapshots are readable again.",
            }
          : {
              label: "Building history",
              title: "The trend starts with the next snapshot",
              body: "Totals follow the repositories present in each sampled snapshot, so roster changes can move the line.",
            }
      ),
    trend
      ? el(
          "p",
          {
            class: "panel-foot",
            text:
              "Totals follow the repositories present in each sampled snapshot.",
          }
        )
      : null
  );

  const recentPanel = el(
    "section",
    { class: "panel", "aria-label": "Recently created repositories" },
    sectionHead("Recently created", "Youngest in this snapshot"),
    recent.length
      ? recentList(recent, category)
      : emptyBlock({
          label: "No creation dates",
          title: "Creation dates are unavailable",
          body: "The snapshot does not include created_at values for these repositories.",
        })
  );

  const onVoteChange = () => drawPickNote();
  document.addEventListener(VOTE_CHANGE_EVENT, onVoteChange);
  signal?.addEventListener(
    "abort",
    () => document.removeEventListener(VOTE_CHANGE_EVENT, onVoteChange),
    { once: true }
  );
  drawPickNote();

  root.replaceChildren(
    masthead,
    kpis,
    pickNoteSlot,
    ...notices,
    el("div", { class: "overview-grid" }, heatPanel, moversPanel),
    el("div", { class: "overview-grid" }, pulsePanel, recentPanel)
  );
}
