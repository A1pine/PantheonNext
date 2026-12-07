import test from "node:test";
import assert from "node:assert/strict";

import {
  attachDeltas,
  buildCategoryTrend,
  buildMovers,
  buildRepoSeries,
  filterRows,
  languageCounts,
  mergeCategoryRows,
  normalizeKey,
  paginate,
  rankRows,
  sortRows,
} from "../../assets/js/metrics.mjs";

const heatRows = [
  {
    repo: " ORG/A ",
    heat_1d: 1,
    heat_3d: 2,
    heat_7d: 3,
    total_heat: 0,
    age_penalty: 1,
  },
  {
    repo: "Org/B",
    heat_1d: 0,
    heat_3d: 0,
    heat_7d: 0,
    total_heat: 0,
    age_penalty: 0.8,
  },
];

const historyRows = [
  {
    repo: "org/B",
    calculated_at: "20261208",
    increment_data: { inc_1d: { stars: 2 } },
  },
];

const snapshotRows = [
  {
    name: "Org/A",
    url: "https://github.com/Org/A",
    language: "Go",
    language_color: "#00ADD8",
    created_at: "2025-01-01T00:00:00Z",
    stars: 12,
    forks: 3,
    watching: 1,
    open_issues: undefined,
    closed_issues: 4,
    open_prs: 1,
    closed_prs: 5,
    contributors: 6,
    commits: undefined,
    last_commit: "2025-12-31T23:00:00Z",
  },
  {
    name: "org/b",
    url: "https://github.com/org/b",
    language: "Python",
    created_at: "2025-02-01T00:00:00Z",
    stars: 10,
    forks: 2,
    watching: 1,
    open_issues: 2,
    closed_issues: 1,
    open_prs: 0,
    closed_prs: 1,
    contributors: 2,
    commits: 5,
    last_commit: "2026-01-01T00:10:00+02:00",
  },
  {
    name: "org/c",
    url: "https://github.com/org/c",
    language: "Python",
    created_at: "2025-03-01T00:00:00Z",
    stars: 2,
    forks: 1,
    watching: 1,
    open_issues: 0,
    closed_issues: 0,
    open_prs: 0,
    closed_prs: 0,
    contributors: 1,
    commits: 1,
    last_commit: "2025-11-30T00:00:00Z",
  },
  {
    name: "org/d",
    url: "https://github.com/org/d",
    language: null,
    created_at: null,
    stars: undefined,
    forks: undefined,
    watching: undefined,
    open_issues: undefined,
    closed_issues: undefined,
    open_prs: undefined,
    closed_prs: undefined,
    contributors: undefined,
    commits: undefined,
    last_commit: null,
  },
  {
    name: " org/a ",
    language: "Rust",
    stars: 999,
  },
];

const previousRows = [
  { name: "org/b", stars: 8 },
  { name: "ORG/A", stars: 10 },
  { name: "org/c", stars: 3 },
];

const joined = attachDeltas(
  mergeCategoryRows(snapshotRows, heatRows, historyRows),
  previousRows
);

test("normalizeKey trims and lowercases", () => {
  assert.equal(normalizeKey("  Org/Repo  "), "org/repo");
  assert.equal(normalizeKey(null), "");
});

test("mergeCategoryRows joins heat and history by normalized name", () => {
  assert.equal(joined.length, 4);
  assert.deepEqual(
    joined.map((row) => row.name),
    ["Org/A", "org/b", "org/c", "org/d"]
  );
  assert.equal(joined[0].heat.total, 0);
  assert.equal(joined[1].heat.total, 0);
  assert.equal(joined[2].heat, null);
  assert.equal(joined[0].history, null);
  assert.equal(joined[1].history.calculated_at, "20261208");
  assert.equal(joined[0].metrics.stars, 12);
  assert.equal(joined[0].metrics.openIssues, null);
  assert.equal(joined[3].language, "Unknown");
  assert.equal(joined[3].metrics.stars, null);
});

test("attachDeltas only compares repos present in the previous snapshot", () => {
  assert.equal(joined[0].inPrevious, true);
  assert.equal(joined[0].delta.stars, 2);
  assert.equal(joined[0].delta.commits, null);
  assert.equal(joined[2].delta.stars, -1);
  assert.equal(joined[3].inPrevious, false);
  assert.equal(joined[3].delta, null);
});

test("rankRows orders by heat, keeps ties stable and null last", () => {
  const ranked = rankRows(Object.freeze(joined.map((row) => Object.freeze(row))));
  assert.deepEqual(
    ranked.map((row) => [row.key, row.heatRank]),
    [
      ["org/a", 1],
      ["org/b", 2],
      ["org/c", null],
      ["org/d", null],
    ]
  );
});

test("buildMovers only includes positive star gains", () => {
  const movers = buildMovers(joined, 1);
  assert.deepEqual(
    movers.items.map((row) => row.key),
    ["org/a"]
  );
  assert.equal(movers.comparableCount, 3);
  assert.equal(movers.totalCount, 4);

  assert.deepEqual(
    buildMovers(joined).items.map((row) => row.key),
    ["org/a", "org/b"]
  );

  const withMissingDelta = [
    ...joined,
    { key: "org/e", delta: { stars: null }, inPrevious: true },
  ];
  assert.equal(buildMovers(withMissingDelta).comparableCount, 3);
});

test("filterRows matches the full name and exact language", () => {
  assert.deepEqual(
    filterRows(joined, { query: "ORG/", language: "Python" }).map(
      (row) => row.key
    ),
    ["org/b", "org/c"]
  );
  assert.deepEqual(
    filterRows(joined, { language: "python" }).map((row) => row.key),
    []
  );
  assert.equal(filterRows(joined, { query: "missing" }).length, 0);
});

test("sortRows keeps null values last in both directions", () => {
  const expected = ["org/a", "org/b", "org/c", "org/d"];
  assert.deepEqual(
    sortRows(joined, { key: "heat", direction: "asc" }).map((row) => row.key),
    expected
  );
  assert.deepEqual(
    sortRows(joined, { key: "heat", direction: "desc" }).map((row) => row.key),
    expected
  );
  assert.deepEqual(
    sortRows(joined, { key: "stars" }).map((row) => row.key),
    expected
  );
  assert.deepEqual(
    sortRows(joined, { key: "lastCommit" }).map((row) => row.key),
    ["org/a", "org/b", "org/c", "org/d"]
  );
});

test("paginate clamps pages and handles empty result sets", () => {
  const page = paginate(joined, 99, 3);
  assert.equal(page.page, 2);
  assert.equal(page.pageCount, 2);
  assert.deepEqual(page.items.map((row) => row.key), ["org/d"]);

  const empty = paginate([], 2, 3);
  assert.equal(empty.page, 1);
  assert.equal(empty.pageCount, 1);
  assert.equal(empty.total, 0);
});

test("category and repository trends use raw or merged rows", () => {
  const series = [
    {
      date: "20261208",
      rows: [...joined, { name: " ORG/A ", stars: 999 }],
    },
    { date: "20261206", rows: [] },
    { date: "20261207", rows: [{ name: "ORG/A", stars: 5, open_issues: 3 }] },
  ];

  assert.deepEqual(buildCategoryTrend(series), [
    { date: "20261206", value: 0, count: 0 },
    { date: "20261207", value: 5, count: 1 },
    { date: "20261208", value: 24, count: 4 },
  ]);

  assert.deepEqual(buildRepoSeries(series, " org/a ", "openIssues"), [
    { date: "20261207", value: 3 },
    { date: "20261208", value: null },
  ]);
});

test("languageCounts sorts by count then language", () => {
  assert.deepEqual(languageCounts(joined), [
    { language: "Python", count: 2 },
    { language: "Go", count: 1 },
    { language: "Unknown", count: 1 },
  ]);
});
