/**
 * Pure data-shaping helpers for the dashboard.  Views decide how to render;
 * this module only merges snapshots, computes deltas and sorts rows.
 */

const METRIC_FIELDS = [
  ["stars", "stars"],
  ["forks", "forks"],
  ["watching", "watching"],
  ["openIssues", "open_issues"],
  ["closedIssues", "closed_issues"],
  ["openPrs", "open_prs"],
  ["closedPrs", "closed_prs"],
  ["contributors", "contributors"],
  ["commits", "commits"],
];

const ACTIVITY_FIELDS = [
  ["commit", "last_commit"],
  ["openPr", "last_open_pr"],
  ["closedPr", "last_closed_pr"],
  ["openIssue", "last_open_issue"],
  ["closedIssue", "last_closed_issue"],
  ["fork", "last_fork"],
];

const RAW_BY_METRIC = Object.fromEntries(
  METRIC_FIELDS.map(([camel, raw]) => [camel, raw])
);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function toNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function normalizeKey(name) {
  return typeof name === "string" ? name.trim().toLowerCase() : "";
}

function indexFirst(rows, field) {
  const index = new Map();
  for (const row of asArray(rows)) {
    const key = normalizeKey(row?.[field]);
    if (key && !index.has(key)) index.set(key, row);
  }
  return index;
}

function metricValue(row, metric) {
  if (row && row.metrics && Object.prototype.hasOwnProperty.call(row.metrics, metric)) {
    return toNumber(row.metrics[metric]);
  }
  const rawField = RAW_BY_METRIC[metric] || metric;
  return toNumber(row?.[rawField]);
}

export function mergeCategoryRows(snapshotRows, heatRows, historyRows) {
  const heatIndex = indexFirst(heatRows, "repo");
  const historyIndex = indexFirst(historyRows, "repo");
  const seen = new Set();
  const rows = [];

  for (const item of asArray(snapshotRows)) {
    const key = normalizeKey(item?.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const heat = heatIndex.get(key);
    const history = historyIndex.get(key) || null;
    const metrics = {};
    const lastActivity = {};

    for (const [camel, raw] of METRIC_FIELDS) {
      metrics[camel] = toNumber(item?.[raw]);
    }
    for (const [camel, raw] of ACTIVITY_FIELDS) {
      lastActivity[camel] = item?.[raw] || null;
    }

    rows.push({
      key,
      name: String(item.name).trim(),
      url: item.url || "",
      language: item.language || "Unknown",
      languageColor: item.language_color || null,
      createdAt: item.created_at || null,
      metrics,
      lastActivity,
      heat: heat
        ? {
            oneDay: toNumber(heat.heat_1d),
            threeDay: toNumber(heat.heat_3d),
            sevenDay: toNumber(heat.heat_7d),
            total: toNumber(heat.total_heat),
            agePenalty: toNumber(heat.age_penalty),
          }
        : null,
      history,
    });
  }

  return rows;
}

export function attachDeltas(rows, previousRows) {
  const previousIndex = indexFirst(previousRows, "name");

  return asArray(rows).map((row) => {
    const previous = previousIndex.get(row.key);
    if (!previous) return { ...row, delta: null, inPrevious: false };

    const delta = {};
    for (const [camel] of METRIC_FIELDS) {
      const currentValue = toNumber(row.metrics?.[camel]);
      const previousValue = metricValue(previous, camel);
      delta[camel] =
        currentValue === null || previousValue === null
          ? null
          : currentValue - previousValue;
    }

    return { ...row, delta, inPrevious: true };
  });
}

function compareKeys(a, b) {
  if (a.key < b.key) return -1;
  if (a.key > b.key) return 1;
  return 0;
}

export function rankRows(rows) {
  const sorted = [...asArray(rows)].sort((a, b) => {
    const aHeat = a.heat?.total ?? null;
    const bHeat = b.heat?.total ?? null;
    if (aHeat === null && bHeat === null) return compareKeys(a, b);
    if (aHeat === null) return 1;
    if (bHeat === null) return -1;
    if (aHeat !== bHeat) return bHeat - aHeat;
    return compareKeys(a, b);
  });

  let rank = 0;
  return sorted.map((row) => {
    const scored = row.heat?.total !== null && row.heat?.total !== undefined;
    return { ...row, heatRank: scored ? ++rank : null };
  });
}

export function buildMovers(rows, limit = 6) {
  const source = asArray(rows);
  const comparableCount = source.filter((row) =>
    Number.isFinite(row.delta?.stars)
  ).length;
  const items = source
    .filter((row) => row.delta && row.delta.stars > 0)
    .sort((a, b) => b.delta.stars - a.delta.stars || compareKeys(a, b))
    .slice(0, Math.max(0, limit));

  return { items, comparableCount, totalCount: source.length };
}

export function filterRows(rows, { query = "", language = "" } = {}) {
  const needle = String(query).trim().toLowerCase();
  return asArray(rows).filter((row) => {
    if (language && row.language !== language) return false;
    if (!needle) return true;
    return row.name.toLowerCase().includes(needle);
  });
}

function sortValue(row, key) {
  switch (key) {
    case "name":
      return row.name ? row.name.toLowerCase() : null;
    case "heat":
      return row.heat?.total ?? null;
    case "stars":
      return row.metrics?.stars ?? null;
    case "deltaStars":
      return row.delta?.stars ?? null;
    case "forks":
      return row.metrics?.forks ?? null;
    case "contributors":
      return row.metrics?.contributors ?? null;
    case "lastCommit": {
      const value = row.lastActivity?.commit;
      const timestamp = typeof value === "string" ? Date.parse(value) : NaN;
      return Number.isNaN(timestamp) ? null : timestamp;
    }
    default:
      return row.heat?.total ?? null;
  }
}

export function sortRows(rows, { key = "heat", direction = "desc" } = {}) {
  const ascending = direction === "asc";

  return [...asArray(rows)].sort((a, b) => {
    const aValue = sortValue(a, key);
    const bValue = sortValue(b, key);

    if (aValue === null && bValue === null) return compareKeys(a, b);
    if (aValue === null) return 1;
    if (bValue === null) return -1;

    let result;
    if (typeof aValue === "string" && typeof bValue === "string") {
      result = aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
    } else {
      result = aValue === bValue ? 0 : aValue < bValue ? -1 : 1;
    }

    if (result === 0) return compareKeys(a, b);
    return ascending ? result : -result;
  });
}

export function paginate(rows, page, pageSize) {
  const source = asArray(rows);
  const total = source.length;
  const size = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 10;
  const requested = Number.isSafeInteger(page) && page > 0 ? page : 1;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(requested, pageCount);
  const start = (current - 1) * size;

  return {
    items: source.slice(start, start + size),
    page: current,
    pageCount,
    total,
  };
}

function uniqueRows(rows) {
  const seen = new Set();
  const unique = [];
  for (const row of asArray(rows)) {
    const key = normalizeKey(row?.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }
  return unique;
}

export function buildCategoryTrend(snapshotSeries, metric = "stars") {
  return asArray(snapshotSeries)
    .map((entry) => ({
      date: entry?.date,
      rows: uniqueRows(entry?.rows),
    }))
    .filter((entry) => typeof entry.date === "string")
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((entry) => {
      let value = 0;
      for (const row of entry.rows) {
        const metricAmount = metricValue(row, metric);
        if (metricAmount !== null) value += metricAmount;
      }
      return { date: entry.date, value, count: entry.rows.length };
    });
}

export function buildRepoSeries(snapshotSeries, key, metric = "stars") {
  const needle = normalizeKey(key);
  const points = [];

  for (const entry of asArray(snapshotSeries)) {
    const row = asArray(entry?.rows).find(
      (candidate) => normalizeKey(candidate?.name) === needle
    );
    if (!row) continue;
    points.push({ date: entry.date, value: metricValue(row, metric) });
  }

  return points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function languageCounts(rows) {
  const counts = new Map();
  for (const row of asArray(rows)) {
    const language = row.language || "Unknown";
    counts.set(language, (counts.get(language) || 0) + 1);
  }

  return [...counts.entries()]
    .map(([language, count]) => ({ language, count }))
    .sort(
      (a, b) => b.count - a.count || (a.language < b.language ? -1 : 1)
    );
}
