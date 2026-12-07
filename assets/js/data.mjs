/**
 * Data access for the static dashboard.
 *
 * The manifest is the primary source of truth.  When it is unavailable the
 * client falls back to a bounded set of candidate dates so a fresh checkout
 * still works without reproducing the old day-by-day 404 burst.
 *
 * Fetches are shared and never aborted by a single caller: an aborted caller
 * stops waiting immediately, while the cached request finishes for whoever
 * navigates back to it.
 */

import { parseDateKey, shiftDateKey, todayKey } from "./format.mjs";

const CATEGORIES = ["science", "general"];
const SNAPSHOT_FILE = /^(science|general)_([0-9]{8})\.json$/;
const MAX_LATEST_CANDIDATES = 4;
const FALLBACK_LATEST_PROBES = 3;
const FALLBACK_PREVIOUS_PROBES = 3;
const FALLBACK_SERIES_POINTS = 3;
const NOT_FOUND = Symbol("notFound");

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

function abortError() {
  return new DOMException("Aborted", "AbortError");
}

function withSignal(start, signal) {
  if (!signal) return start();
  if (signal.aborted) return Promise.reject(abortError());

  return new Promise((resolve, reject) => {
    let settled = false;
    let promise = null;

    function cleanup() {
      signal.removeEventListener("abort", onAbort);
    }
    function settle(callback, value) {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    }
    function onAbort() {
      settle(reject, abortError());
    }

    signal.addEventListener("abort", onAbort, { once: true });
    try {
      promise = start();
    } catch (error) {
      settle(reject, error);
      return;
    }
    if (signal.aborted) onAbort();

    promise.then(
      (value) => settle(resolve, value),
      (error) => settle(reject, error)
    );
  });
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
    const isWellFormed =
      raw &&
      typeof raw === "object" &&
      Array.isArray(raw.dates) &&
      raw.files &&
      typeof raw.files === "object" &&
      !Array.isArray(raw.files);

    if (!isWellFormed) {
      categories[category] = { valid: false, dates: [], files: {} };
      continue;
    }

    const dates = [];
    const files = {};

    for (const date of raw.dates) {
      if (typeof date !== "string" || parseDateKey(date) === null) continue;
      const file = raw.files[date];
      if (typeof file !== "string") continue;
      const match = SNAPSHOT_FILE.exec(file);
      if (match === null || match[1] !== category || match[2] !== date) continue;
      dates.push(date);
      files[date] = file;
    }

    dates.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    // An explicitly empty category (dates: [], files: {}) is authoritative.
    // A category that lists dates but yields no valid file mapping is broken
    // and must not suppress the bounded fallback.
    const explicitlyEmpty =
      raw.dates.length === 0 && Object.keys(raw.files).length === 0;
    categories[category] = {
      valid: dates.length > 0 || explicitlyEmpty,
      dates,
      files,
    };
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

function scoreRowsForDate(rows, date) {
  if (!Array.isArray(rows)) return [];
  return rows.filter((row) => row?.calculated_at === date);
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

  async function requestJSON(path) {
    const url = urlFor(path);
    if (cache.has(url)) return cache.get(url);

    const pending = (async () => {
      let response;
      try {
        response = await request(url, {
          headers: { Accept: "application/json" },
        });
      } catch (error) {
        if (isAbortError(error)) throw error;
        throw new DataError(`Could not reach ${url}`, {
          code: "network",
          url,
        });
      }

      if (response.status === 404) return NOT_FOUND;
      if (!response.ok) {
        throw new DataError(`Request failed with HTTP ${response.status}`, {
          code: "http",
          url,
          status: response.status,
        });
      }

      try {
        return await response.json();
      } catch (error) {
        if (isAbortError(error)) throw error;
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
      if (cache.get(url) === pending) cache.delete(url);
      throw error;
    }
  }

  async function manifest() {
    if (!manifestPromise) {
      manifestPromise = requestJSON("./status/index.json")
        .then((payload) =>
          payload === NOT_FOUND ? null : parseManifest(payload)
        )
        .catch((error) => {
          if (isAbortError(error)) throw error;
          return null;
        });
    }
    return manifestPromise;
  }

  async function heatRows(category) {
    if (!isCategory(category)) return null;
    try {
      const payload = await requestJSON(`./scores/${category}_heat.json`);
      return payload === NOT_FOUND || !Array.isArray(payload) ? null : payload;
    } catch (error) {
      if (isAbortError(error)) throw error;
      return null;
    }
  }

  async function historyRows(category) {
    if (!isCategory(category)) return null;
    try {
      const payload = await requestJSON(`./scores/${category}_history.json`);
      return payload === NOT_FOUND || !Array.isArray(payload) ? null : payload;
    } catch (error) {
      if (isAbortError(error)) throw error;
      return null;
    }
  }

  async function loadSnapshot(category, date) {
    if (!isCategory(category) || parseDateKey(date) === null) {
      return { rows: null, error: null };
    }
    try {
      const payload = await requestJSON(`./status/${category}_${date}.json`);
      if (payload === NOT_FOUND) return { rows: null, error: null };
      if (!Array.isArray(payload)) {
        return {
          rows: null,
          error: new DataError("Snapshot payload is not a list", {
            code: "parse",
            url: urlFor(`./status/${category}_${date}.json`),
          }),
        };
      }
      return { rows: payload, error: null };
    } catch (error) {
      if (isAbortError(error)) throw error;
      return { rows: null, error };
    }
  }

  async function latestInternal(category) {
    if (!isCategory(category)) {
      throw new DataError(`Unknown category: ${category}`, { code: "config" });
    }
    if (latestCache.has(category)) return latestCache.get(category);

    const pending = (async () => {
      const [manifestValue, heat] = await Promise.all([
        manifest(),
        heatRows(category),
      ]);
      const today = todayKey(now());
      const candidates = [];

      const manifestCategory = manifestValue?.categories[category];
      if (manifestCategory?.valid) {
        // The manifest is authoritative: an explicitly empty category means
        // no snapshot, not "guess newer dates".
        candidates.push(...manifestCategory.dates.slice(0, 3));
      } else {
        const fallbackHeatDate = heatDate(heat);
        if (fallbackHeatDate) candidates.push(fallbackHeatDate);
        for (let offset = 0; offset < FALLBACK_LATEST_PROBES; offset += 1) {
          candidates.push(shiftDateKey(today, -offset));
        }
        candidates.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
      }

      const tried = uniqueCandidates(candidates).slice(0, MAX_LATEST_CANDIDATES);
      let lastError = null;

      for (const date of tried) {
        const result = await loadSnapshot(category, date);
        if (result.rows) {
          return { category, date, snapshot: result.rows, heat };
        }
        if (result.error) lastError = result.error;
      }

      if (lastError) {
        throw new DataError(
          `Snapshot data could not be loaded: ${lastError.message}`,
          { code: lastError.code, url: lastError.url, status: lastError.status }
        );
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
      if (latestCache.get(category) === pending) latestCache.delete(category);
      throw error;
    }
  }

  async function previousInternal(category, beforeDate, signal) {
    const manifestValue = await manifest();
    if (signal?.aborted) throw abortError();
    const manifestCategory = manifestValue?.categories[category];
    let candidates = [];
    let fromManifest = false;

    if (manifestCategory?.valid) {
      candidates = manifestCategory.dates
        .filter((date) => date < beforeDate)
        .slice(0, 3);
      fromManifest = candidates.length > 0;
    } else {
      for (
        let offset = 1;
        offset <= FALLBACK_PREVIOUS_PROBES;
        offset += 1
      ) {
        candidates.push(shiftDateKey(beforeDate, -offset));
      }
    }

    let lastError = null;
    let manifestMiss = false;
    for (const date of uniqueCandidates(candidates)) {
      if (signal?.aborted) throw abortError();
      const result = await loadSnapshot(category, date);
      if (result.rows) return { date, rows: result.rows, error: null };
      if (result.error) lastError = result.error;
      else if (fromManifest) manifestMiss = true;
    }

    if (lastError) return { date: null, rows: [], error: lastError };
    if (manifestMiss) {
      return {
        date: null,
        rows: [],
        error: new DataError(
          "The manifest lists an earlier snapshot that is missing.",
          { code: "missing" }
        ),
      };
    }
    return null;
  }

  async function seriesInternal(category, { limit = 8 } = {}, signal) {
    const current = await latestInternal(category);
    if (signal?.aborted) throw abortError();
    const manifestValue = await manifest();
    const manifestDates = manifestValue?.categories[category].valid
      ? manifestValue.categories[category].dates.filter(
          (date) => date < current.date
        )
      : [];

    const older = [];
    if (manifestDates.length === 0) {
      let cursor = current.date;
      const attempts = Math.min(
        FALLBACK_SERIES_POINTS,
        Math.max(0, limit - 1)
      );
      for (let index = 0; index < attempts; index += 1) {
        if (signal?.aborted) throw abortError();
        const previousSnapshot = await previousInternal(
          category,
          cursor,
          signal
        );
        if (!previousSnapshot?.date) break;
        older.push(previousSnapshot.date);
        cursor = previousSnapshot.date;
      }
    } else {
      older.push(...manifestDates);
    }

    const ordered = uniqueCandidates([current.date, ...older]).slice(
      0,
      Math.max(1, limit)
    );

    const entries = [];
    for (const date of ordered) {
      if (signal?.aborted) throw abortError();
      const rows =
        date === current.date
          ? current.snapshot
          : (await loadSnapshot(category, date)).rows;
      if (rows) entries.push({ date, rows });
    }

    return entries.sort((a, b) =>
      a.date < b.date ? -1 : a.date > b.date ? 1 : 0
    );
  }

  async function bundleInternal(
    category,
    { withPrevious = true, withHistory = false, withSeries = false } = {},
    signal
  ) {
    const current = await latestInternal(category);
    if (signal?.aborted) throw abortError();
    const [previousSnapshot, history] = await Promise.all([
      withPrevious ? previousInternal(category, current.date, signal) : null,
      withHistory ? historyRows(category) : null,
    ]);
    if (signal?.aborted) throw abortError();
    const seriesValue = withSeries
      ? await seriesInternal(category, {}, signal)
      : null;
    const heatDateValue = heatDate(current.heat);

    return {
      category,
      date: current.date,
      snapshot: current.snapshot,
      heatDate: heatDateValue,
      heatRows: scoreRowsForDate(current.heat, current.date),
      previousDate: previousSnapshot?.date || null,
      previousRows: previousSnapshot?.rows || [],
      previousError: previousSnapshot?.error || null,
      historyRows: scoreRowsForDate(history, current.date),
      series: seriesValue,
    };
  }

  function refresh() {
    cache.clear();
    latestCache.clear();
    manifestPromise = null;
  }

  return {
    bundle: (category, { signal, ...options } = {}) =>
      withSignal(() => bundleInternal(category, options, signal), signal),
    history: (category, { signal } = {}) =>
      withSignal(() => historyRows(category), signal),
    latest: (category, { signal } = {}) =>
      withSignal(() => latestInternal(category), signal),
    manifest,
    refresh,
    series: (category, { signal, limit } = {}) =>
      withSignal(() => seriesInternal(category, { limit }, signal), signal),
    snapshot: (category, date, { signal } = {}) =>
      withSignal(
        () => loadSnapshot(category, date).then((result) => result.rows),
        signal
      ),
  };
}
