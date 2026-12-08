import { el, methodSkeleton } from "../ui.mjs";
import { t } from "../i18n.mjs";

export function skeleton() {
  return methodSkeleton();
}

function section(title, ...content) {
  return [el("h2", { text: title }), ...content];
}

export function render(root) {
  const head = el(
    "header",
    { class: "method-head" },
    el("p", { class: "eyebrow", text: t("Method") }),
    el("h1", { class: "display" }, t("How the heat index works.")),
    el("p", {
      class: "lede",
      text: t(
        "PantheonNext watches a curated list of open-source research projects, captures a daily GitHub snapshot, and turns recent movement into a comparative heat score. It is a reading aid, not a verdict on research quality."
      ),
    })
  );

  const main = el(
    "div",
    { class: "method-main" },
    el(
      "div",
      { class: "prose" },
        ...section(
          t("What is measured"),
          el("p", {
            text: t(
              "Each category has its own watchlist. The Science list focuses on automated research and scientific agents; the General list tracks adjacent tooling and agent infrastructure. Every daily run records stars, forks, watchers, issues, pull requests, mentionable users and commits for each repository."
            ),
          }),
          el("p", {
            text: t(
              "Rankings are normalized within a category. A score of 48.9 means 48.9 on that category's scale for that day; it cannot be compared directly with the other category or with a different day's ranking."
            ),
          })
        ),
        ...section(
          t("The base score"),
          el("p", {
            text: t(
              "The base score combines three views of a project. Time activity rewards recent events; developer activity rewards issue and pull-request throughput; community activity rewards breadth of attention."
            ),
          }),
          el(
            "div",
            { class: "formula" },
            "base = 0.40 × time + 0.30 × developer + 0.30 × community",
            el("br"),
            "time = average of six recency scores (commit, open/closed issue, open/closed PR, fork)",
            el("br"),
            "developer = 60 × PR close rate + 40 × issue close rate",
            el("br"),
            "community = 0.35 × stars + 0.25 × forks + 0.20 × watchers",
            el("br"),
            "          + 0.10 × min(open issues, 2000) + 0.10 × min(open PRs, 2000)",
            el("br"),
            "final base = base × age factor"
          ),
          el("p", {
            text: t(
              "Recency scores fall from 100 to 0 over roughly 30 days. Community activity is capped at 100, so very large repositories can saturate that component; the detail page shows the raw component values rather than hiding the cap."
            ),
          })
        ),
        ...section(
          t("Age factor"),
          el("p", {
            text: t(
              "Older repositories receive a multiplier so that a long-established project does not outrank a new project on accumulated size alone."
            ),
          }),
          el(
            "table",
            { class: "method-table" },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", { text: t("Repository age") }),
                el("th", { text: t("Factor") })
              )
            ),
            el(
              "tbody",
              {},
              el("tr", {}, el("td", { text: t("Up to 1 year") }), el("td", { text: "1.00" })),
              el("tr", {}, el("td", { text: t("1 to 2 years") }), el("td", { text: t("1.00 → 0.30 (linear)") })),
              el("tr", {}, el("td", { text: t("2 years or more") }), el("td", { text: "0.30" }))
            )
          )
        ),
        ...section(
          t("Momentum and total heat"),
          el("p", {
            text: t(
              "Score.py compares the current snapshot with the exact 1-, 3- and 7-day snapshots. All numeric movement values in the category and window share one min–max normalization pool; the five values for a repository are then averaged. Negative movement is clamped to zero for scoring, so heat measures positive activity only."
            ),
          }),
          el(
            "div",
            { class: "formula" },
            "window = average of normalized increments for the window",
            el("br"),
            "heat = 0.40 × 1-day + 0.30 × 3-day + 0.30 × 7-day"
          ),
          el("p", {
            text: t(
              "When a window has no matching earlier snapshot, every value in that window falls back to 50% of the age-adjusted base score. This is why a fresh deployment can show equal 1-, 3- and 7-day scores. The detail page marks that fallback explicitly."
            ),
          }),
          el(
            "p",
            { class: "notice" },
            el("strong", { text: t("Two different deltas. ") }),
            t(
              "The heat calculation clamps negative movement to zero. The “Δ stars” column in Rankings is a raw snapshot-to-snapshot difference and can be negative."
            )
          )
        ),
        ...section(
          t("Snapshots, gaps and freshness"),
          el("p", {
            text: t(
              "The GitHub Action runs daily around 16:00 UTC and keeps eight snapshot files (D-7 through D) so the seven-day window has a baseline. If a run fails, or a repository is missing from an older file, the recorded-increment table shows the gap. The heat window still uses the 50% fallback described above; PantheonNext never invents a recorded increment."
            ),
          }),
          el("p", {
            text: t(
              "The interface always names the snapshot date it is showing. A snapshot older than two days is marked as stale. Scores are only merged when their calculated_at date matches the snapshot date; otherwise the repository is shown as unscored and the mismatch is explained."
            ),
          })
        ),
        ...section(
          t("Your daily pick"),
          el("p", {
            text: t(
              "The daily pick is a personal bookmark stored in this browser's localStorage. It resets at local midnight, allows one repository per day, and never changes heat, rankings or any server-side data. Clearing site data clears the pick."
            ),
          })
        ),
        ...section(
          t("Page state"),
          el("p", {
            text: t(
              "Category, search, sort, filters and page are encoded in the hash URL, so navigation and reloads restore them. The two-repository comparison tray is intentionally session-only: normal navigation keeps the selection, while a full page reload clears it."
            ),
          })
        ),
        ...section(
          t("Reading the numbers"),
          el("ul", {},
            el("li", { text: t("Heat rewards movement, not importance. A small, fast-growing project can outrank a large, quiet one.") }),
            el("li", { text: t("Community activity saturates at 100; compare the component values on the detail page rather than reading total heat alone.") }),
            el("li", { text: t("The contributor field is GitHub's mentionable-user count, not a count of commit authors.") }),
            el("li", { text: t("A high star count is not a high heat score by itself. Stars enter both the base score and the increment windows.") }),
            el("li", { text: t("Unscored repositories remain searchable and sortable; they are not silently removed from the list.") })
          )
        ),
        ...section(
          t("Source and corrections"),
          el("p", {
            text: t(
              "The scoring logic lives in score.py; the watchlists live in repos/science.json and repos/general.json. Both are open source."
            ),
          }),
          el(
            "p",
            {},
            el(
              "a",
              {
                class: "method-link",
                href: "https://github.com/A1pine/PantheonNext",
                target: "_blank",
                rel: "noopener noreferrer",
              },
              t("View the source ↗")
            )
          ),
          el(
            "p",
            {},
            el(
              "a",
              {
                class: "method-link",
                href: "https://github.com/A1pine/PantheonNext/issues",
                target: "_blank",
                rel: "noopener noreferrer",
              },
              t("Suggest a repository or correction ↗")
            )
          )
        )
      )
  );

  const aside = el(
    "aside",
    { class: "method-aside" },
    el("p", { class: "eyebrow", text: t("At a glance") }),
    el(
      "dl",
      { class: "method-facts" },
      ...[
        ["Base weights", "40 / 30 / 30"],
        ["Heat windows", "1 / 3 / 7 days"],
        ["Snapshot set", "D-7 … D"],
        ["Daily update", "~16:00 UTC"],
        ["Daily pick", "Local only"],
      ].map(([term, value]) =>
        el(
          "div",
          {},
          el("dt", { text: t(term) }),
          el("dd", { text: t(value) })
        )
      )
    ),
    el(
      "p",
      { class: "method-aside-links" },
      el(
        "a",
        {
          href: "https://github.com/A1pine/PantheonNext/blob/main/score.py",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        "score.py"
      ),
      " · ",
      el(
        "a",
        {
          href: "https://github.com/A1pine/PantheonNext/tree/main/repos",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        t("watchlists")
      ),
      " · ",
      el(
        "a",
        {
          href: "https://github.com/A1pine/PantheonNext",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        t("source")
      )
    )
  );

  root.replaceChildren(
    el(
      "article",
      { class: "method" },
      head,
      el("div", { class: "method-grid" }, main, aside)
    )
  );
}
