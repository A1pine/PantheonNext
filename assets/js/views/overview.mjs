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
      {
        title: t("{name} stars across {count} snapshots", {
          name: row.name,
          count: series.length,
        }),
      }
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
            text: t("{stars} stars · {language}", {
              stars: formatCompact(row.metrics.stars),
              language: row.language,
            }),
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
          localizedRelative(row.createdAt)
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
    label: t("Total stars · {category}", {
      category: categoryLabel(category),
    }),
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
              t("Your pick today · "),
              repoLink(pickedRow, category, "pick-note-link"),
              " →"
            ),
          ]
        : [])
    );
  }

  setSnapshotChip(bundle.date);
  setDocumentTitle(t("Overview · {category}", { category: categoryLabel(category) }));

  const masthead = el(
    "section",
    { class: "masthead" },
    el(
      "div",
      { class: "masthead-top" },
      categoryTabs("overview", category),
      el("span", {
        class: "snapshot-line",
        text: t("{date} · {age}", {
          date: localizedDate(bundle.date),
          age: localizedAge(ageDays),
        }),
      })
    ),
    el("h1", { class: "display" }, t("The research heat index.")),
    el(
      "p",
      { class: "lede" },
      t(
        "Tracking {count} repositories in {category}. Heat blends recent activity, momentum and repository age; it is comparative, not a quality score.",
        { count: rows.length, category: categoryLabel(category) }
      )
    ),
    el(
      "div",
      { class: "signals" },
      signalCell(
        t("Heat leader"),
        leader
          ? [
              repoLink(leader, category, "signal-repo"),
              el("span", {
                class: "mono",
                text: formatScore(leader.heat.total),
              }),
            ]
          : [el("span", { class: "muted", text: t("Not scored yet") })],
        leader
          ? [
              t("Total heat · 0–100 · {count} repositories scored", {
                count: scored.length,
              }),
            ]
          : [t("The latest snapshot has no score rows.")]
      ),
      signalCell(
        t("Largest star gain"),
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
                text: t(bundle.previousDate ? "No positive gains" : "Awaiting baseline"),
              }),
            ],
        bundle.previousDate
          ? [
              t("Since {date}", { date: localizedDate(bundle.previousDate) }),
              gapDays === 1
                ? t(" · 1 day")
                : t(" · {count} days", { count: gapDays }),
              t(" · {comparable} of {total} comparable", {
                comparable: movers.comparableCount,
                total: movers.totalCount,
              }),
            ]
          : bundle.previousError
            ? [t("The earlier snapshot could not be read; deltas are unavailable.")]
            : [t("This is the first snapshot. Deltas appear after the next daily run.")]
      ),
      signalCell(
        t("Snapshot"),
        [el("span", { text: localizedDate(bundle.date) })],
        [
          t("{age} · {scored} of {total} scored", {
            age: localizedAge(ageDays),
            scored: scored.length,
            total: rows.length,
          }),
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
      el("p", { class: "kpi-label", text: t("Repositories") })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: String(scored.length) }),
      el("p", { class: "kpi-label", text: t("Scored") })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: formatCompact(starTotal) }),
      el("p", { class: "kpi-label", text: t("Total stars") })
    ),
    el(
      "div",
      { class: "kpi" },
      el("div", { class: "kpi-value", text: String(languageTotal) }),
      el("p", { class: "kpi-label", text: t("Languages") })
    )
  );

  const notices = [];
  if (ageDays > 2) {
    notices.push(
      notice(
        el("strong", { text: t("This snapshot is getting old. ") }),
        t("The newest file is {age}; the daily update may have stalled.", {
          age: localizedAge(ageDays),
        })
      )
    );
  }
  if (heatMismatch) {
    const scoresAreNewer = heatMismatch > bundle.date;
    notices.push(
      notice(
        el("strong", { text: t("Scores and snapshot differ. ") }),
        scoresAreNewer
          ? t(
              "Heat has been calculated for {scoreDate}, but the newest snapshot file is {snapshotDate}. Scores are withheld until the matching snapshot is available.",
              {
                scoreDate: localizedDate(heatMismatch),
                snapshotDate: localizedDate(bundle.date),
              }
            )
          : t(
              "Heat was last calculated on {scoreDate}, while this snapshot is from {snapshotDate}. Unscored repositories are shown as such.",
              {
                scoreDate: localizedDate(heatMismatch),
                snapshotDate: localizedDate(bundle.date),
              }
            )
      )
    );
  }

  const heatPanel = el(
    "section",
    { class: "panel", "aria-label": t("Heat leaders") },
    sectionHead(
      t("Heat leaders"),
      scored.length
        ? t("Top {shown} of {scored} scored", {
            shown: Math.min(12, scored.length),
            scored: scored.length,
          })
        : t("No scored repositories")
    ),
    scored.length
      ? renderRankBars(rows, { category, limit: 12 })
      : emptyBlock({
          label: t("Scores unavailable"),
          title: t("No heat scores in this snapshot"),
          body: t(
            "The ranking will populate when score.py has calculated heat for the same snapshot date."
          ),
        }),
    el(
      "p",
      { class: "panel-foot" },
      el("a", { href: buildRankingsHash(category) }, t("All rankings →"))
    )
  );

  const moversPanel = el(
    "section",
    { class: "panel", "aria-label": t("Star movers") },
    sectionHead(
      t("Movers"),
      bundle.previousDate
        ? t("Stars since {date}", { date: localizedDate(bundle.previousDate) })
        : bundle.previousError
          ? t("History unavailable")
          : t("No earlier snapshot")
    ),
    movers.items.length
      ? moverList(movers.items, bundle, category)
      : emptyBlock(
          bundle.previousDate
            ? {
                label: t("No gains"),
                title: t("Nothing rose since {date}", {
                  date: localizedDate(bundle.previousDate),
                }),
                body: t(
                  "Star totals were flat or lower across the comparable repositories."
                ),
              }
            : bundle.previousError
              ? {
                  label: t("History unavailable"),
                  title: t("The earlier snapshot could not be read"),
                  body: t(
                    "The latest snapshot is shown. Deltas and sparklines return when the data service recovers."
                  ),
                }
              : {
                  label: t("First snapshot"),
                  title: t("Momentum starts with the next snapshot"),
                  body: t("The next daily run adds the first comparison."),
                }
        ),
    bundle.previousDate
      ? el(
          "p",
          {
            class: "panel-foot",
            text: t(
              "{comparable} of {total} repositories have an earlier snapshot.",
              {
                comparable: movers.comparableCount,
                total: movers.totalCount,
              }
            ),
          }
        )
      : null
  );

  const pulsePanel = el(
    "section",
    { class: "panel", "aria-label": t("Stars tracked over time") },
    sectionHead(
      t("Stars tracked"),
      trend
        ? t("{count} snapshots sampled", { count: trendPoints.length })
        : bundle.previousError
          ? t("History unavailable")
          : t("First snapshot")
    ),
    trend ||
      emptyBlock(
        bundle.previousError
          ? {
              label: t("History unavailable"),
              title: t("The earlier snapshot could not be read"),
              body: t(
                "No line is drawn from a single point. The chart returns when earlier snapshots are readable again."
              ),
            }
          : {
              label: t("Building history"),
              title: t("The trend starts with the next snapshot"),
              body: t(
                "Totals follow the repositories present in each sampled snapshot, so roster changes can move the line."
              ),
            }
      ),
    trend
      ? el(
          "p",
          {
            class: "panel-foot",
            text: t(
              "Totals follow the repositories present in each sampled snapshot."
            ),
          }
        )
      : null
  );

  const recentPanel = el(
    "section",
    { class: "panel", "aria-label": t("Recently created repositories") },
    sectionHead(t("Recently created"), t("Youngest in this snapshot")),
    recent.length
      ? recentList(recent, category)
      : emptyBlock({
          label: t("No creation dates"),
          title: t("Creation dates are unavailable"),
          body: t(
            "The snapshot does not include created_at values for these repositories."
          ),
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
