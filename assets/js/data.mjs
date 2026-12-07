/**
 * Data access for the static dashboard.
 *
 * The manifest is the primary source of truth.  When it is unavailable the
 * client falls back to a bounded set of candidate dates so a fresh checkout
 * still works without reproducing the old day-by-day 404 burst.
 */

import { parseDateKey, shiftDateKey, todayKey } from "./format.mjs";

const CATEGORIES = ["science", "general"];
const SNAPSHOT_FILE = /^(science|general)_([0-9]{8})\.json$/;
const MAX_LATEST_CANDIDATES = 4;
const FALLBACK_LATEST_PROBES = 3;
const FALLBACK_PREVIOUS_PROBES = 3;

export class DataError extends Error {
  constructor(message, { code = "data", url = null, status = null } = {}) {
    super(message);
    this.name = "DataError";
    this.code = code;
    this.url = url;
    this.status = status;
  }
}

export function isAbortError(error) {
  return error?.name === "AbortError";
}

function isCategory(value) {
  return CATEGORIES.includes(value);
}

export function parseManifest(value) {
  if (
    !value ||
    value.version !== 1 ||
    !value.categories ||
    typeof value.categories !== "object"
  ) {
    return null;
  }

  const categories = {};
  for (const category of CATEGORIES) {
    const raw = value.categories[category];
    const rawDates = Array.isArray(raw?.dates) ? raw.dates : [];
    const rawFiles =
      raw?.files && typeof raw.files === "object" ? raw.files : {};
    const dates = [];
    const files = {};

    for (const date of rawDates) {
      if (typeof date !== "string" || parseDateKey(date) === null) continue;
      const file = rawFiles[date];
      if (typeof file !== "string") continue;
      const match = SNAPSHOT_FILE.exec(file);
      if (match === null || match[1] !== category || match[2] !== date) continue;
      dates.push(date);
      files[date] = file;
    }

    dates.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    categories[category] = { dates, files };
  }

  return {
    version: 1,
    generatedAt:
      typeof value.generated_at === "string" ? value.generated_at : null,
    categories,
  };
}

function heatDate(heatRows) {
  if (!Array.isArray(heatRows)) return null;
  for (const row of heatRows) {
    const date = row?.calculated_at;
    if (typeof date === "string" && parseDateKey(date) !== null) return date;
  }
  return null;
}

function uniqueCandidates(values) {
  const seen = new Set();
  const dates = [];
  for (const value of values) {
    if (typeof value !== "string" || parseDateKey(value) === null) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    dates.push(value);
  }
  return dates;
}

export function createDataClient({
  baseUrl,
  fetchImpl,
  now = () => new Date(),
} = {}) {
  const root =
    baseUrl ||
    (typeof document !== "undefined" && document.baseURI) ||
    "http://localhost/";
  const request = fetchImpl || globalThis.fetch;
  const cache = new Map();
  const latestCache = new Map();
  let manifestPromise = null;

  function urlFor(path) {
    return new URL(path, root).toString();
  }

  async function requestJSON(path, { signal } = {}) {
    const url = urlFor(path);
    if (cache.has(url)) return cache.get(url);

    const pending = (async () => {
      let response;
      try {
        response = await request(url, {
          signal,
          headers: { Accept: "application/json" },
        });
      } catch (error) {
        if (isAbortError(error)) throw error;
        throw new DataError(`Could not reach ${url}`, {
          code: "network",
          url,
        });
      }

      if (response.status === 404) return null;
      if (!response.ok) {
        throw new DataError(`Request failed with HTTP ${response.status}`, {
          code: "http",
          url,
          status: response.status,
        });
      }

      try {
        return await response.json();
      } catch {
        throw new DataError(`Invalid JSON at ${url}`, {
          code: "parse",
          url,
        });
      }
    })();

    cache.set(url, pending);
    try {
      return await pending;
    } catch (error) {
      cache.delete(url);
      throw error;
    }
  }

  async function manifest() {
    if (!manifestPromise) {
      manifestPromise = requestJSON("./status/index.json")
        .then(parseManifest)
        .catch((error) => {
          if (isAbortError(error)) throw error;
          return null;
        });
    }
    return manifestPromise;
  }

  async function heatRows(category, { signal } = {}) {
    if (!isCategory(category)) return null;
    try {
      const payload = await requestJSON(`./scores/${category}_heat.json`, {
        signal,
      });
      return Array.isArray(payload) ? payload : null;
    } catch (error) {
      if (isAbortError(error)) throw error;
      return null;
    }
  }

  async function historyRows(category, { signal } = {}) {
    if (!isCategory(category)) return null;
    try {
      const payload = await requestJSON(`./scores/${category}_history.json`, {
        signal,
      });
      return Array.isArray(payload) ? payload : null;
    } catch (error) {
      if (isAbortError(error)) throw error;
      return null;
    }
  }

  async function snapshotRows(category, date, { signal } = {}) {
    if (!isCategory(category) || parseDateKey(date) === null) return null;
    try {
      const payload = await requestJSON(`./status/${category}_${date}.json`, {
        signal,
      });
      return Array.isArray(payload) ? payload : null;
    } catch (error) {
      if (isAbortError(error)) throw error;
      return null;
    }
  }

  async function latest(category, { signal } = {}) {
    if (!isCategory(category)) {
      throw new DataError(`Unknown category: ${category}`, { code: "config" });
    }
    if (latestCache.has(category)) return latestCache.get(category);

    const pending = (async () => {
      const [manifestValue, heat] = await Promise.all([
        manifest(),
        heatRows(category, { signal }),
      ]);

      const candidates = [];
      if (manifestValue) {
        candidates.push(
          ...manifestValue.categories[category].dates.slice(0, 3)
        );
      }
      const fallbackHeatDate = heatDate(heat);
      if (fallbackHeatDate) candidates.push(fallbackHeatDate);

      if (candidates.length === 0) {
        const today = todayKey(now());
        for (let offset = 0; offset < FALLBACK_LATEST_PROBES; offset += 1) {
          candidates.push(shiftDateKey(today, -offset));
        }
      }

      const tried = uniqueCandidates(candidates).slice(0, MAX_LATEST_CANDIDATES);
      for (const date of tried) {
        const snapshot = await snapshotRows(category, date, { signal });
        if (snapshot) {
          return { category, date, snapshot, heat };
        }
      }

      throw new DataError(
        `No ${category} snapshot was found (checked ${tried.join(", ") || "0 dates"}).`,
        { code: "missing" }
      );
    })();

    latestCache.set(category, pending);
    try {
      return await pending;
    } catch (error) {
      latestCache.delete(category);
      throw error;
    }
  }

  async function previous(category, beforeDate, { signal } = {}) {
    const manifestValue = await manifest();
    let candidates = [];

    if (manifestValue) {
      candidates = manifestValue.categories[category].dates
        .filter((date) => date < beforeDate)
        .slice(0, 3);
    } else {
      for (
        let offset = 1;
        offset <= FALLBACK_PREVIOUS_PROBES;
        offset += 1
      ) {
        candidates.push(shiftDateKey(beforeDate, -offset));
      }
    }

    for (const date of uniqueCandidates(candidates)) {
      const rows = await snapshotRows(category, date, { signal });
      if (rows) return { date, rows };
    }
    return null;
  }

  async function series(category, { limit = 8, signal } = {}) {
    const current = await latest(category, { signal });
    const manifestValue = await manifest();
    const allDates = manifestValue
      ? manifestValue.categories[category].dates
      : [];
    const ordered = uniqueCandidates([
      current.date,
      ...allDates.filter((date) => date < current.date),
    ]).slice(0, Math.max(1, limit));

    const entries = [];
    for (const date of ordered) {
      const rows =
        date === current.date
          ? current.snapshot
          : await snapshotRows(category, date, { signal });
      if (rows) entries.push({ date, rows });
    }

    return entries.sort((a, b) =>
      a.date < b.date ? -1 : a.date > b.date ? 1 : 0
    );
  }

  async function bundle(
    category,
    { signal, withPrevious = true, withHistory = false, withSeries = false } = {}
  ) {
    const current = await latest(category, { signal });
    const [previousSnapshot, history] = await Promise.all([
      withPrevious ? previous(category, current.date, { signal }) : null,
      withHistory ? historyRows(category, { signal }) : null,
    ]);
    const seriesValue = withSeries
      ? await series(category, { signal })
      : null;

    return {
      category,
      date: current.date,
      snapshot: current.snapshot,
      heatRows: Array.isArray(current.heat) ? current.heat : [],
      previousDate: previousSnapshot?.date || null,
      previousRows: previousSnapshot?.rows || [],
      historyRows: Array.isArray(history) ? history : [],
      series: seriesValue,
    };
  }

  function refresh() {
    cache.clear();
    latestCache.clear();
    manifestPromise = null;
  }

  return {
    bundle,
    history: historyRows,
    latest,
    manifest,
    refresh,
    series,
    snapshot: snapshotRows,
  };
}
