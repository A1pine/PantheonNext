/**
 * Hash-route parsing and construction.  Kept pure so it can be tested without
 * a browser and so query-state links remain stable on GitHub Pages.
 */

const SORT_KEYS = new Set([
  "heat",
  "stars",
  "deltaStars",
  "forks",
  "contributors",
  "lastCommit",
  "name",
]);

function categoryOf(value) {
  return value === "general" ? "general" : "science";
}

function paramsOf(value) {
  if (typeof value === "string") return new URLSearchParams(value);
  const params = new URLSearchParams();
  if (value && typeof value === "object") {
    for (const key of ["q", "lang", "sort", "dir", "page"]) {
      if (value[key] !== undefined && value[key] !== null) {
        params.set(key, String(value[key]));
      }
    }
  }
  return params;
}

export function parseRankingsState(value = "") {
  const params = paramsOf(value);
  const rawPage = params.get("page");
  const pageNumber = rawPage !== null && /^\d+$/.test(rawPage)
    ? Number(rawPage)
    : 0;
  const sort = params.get("sort");
  const dir = params.get("dir");

  return {
    q: params.get("q") || "",
    lang: params.get("lang") || "",
    sort: SORT_KEYS.has(sort) ? sort : "heat",
    dir: dir === "asc" ? "asc" : "desc",
    page:
      Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1,
  };
}

export function parseHash(hash) {
  const fallback = { view: "overview", category: "science" };
  if (typeof hash !== "string" || !hash.startsWith("#/")) return fallback;

  const raw = hash.slice(2);
  const queryStart = raw.indexOf("?");
  const path = queryStart === -1 ? raw : raw.slice(0, queryStart);
  const query = queryStart === -1 ? "" : raw.slice(queryStart + 1);
  const parts = path.split("/");
  const [view, categoryPart] = parts;

  if (view === "method" && parts.length === 1) {
    return { view: "method" };
  }

  if (view === "overview" && parts.length === 2 && categoryPart) {
    return { view: "overview", category: categoryOf(categoryPart) };
  }

  if (view === "rankings" && parts.length === 2 && categoryPart) {
    return {
      view: "rankings",
      category: categoryOf(categoryPart),
      state: parseRankingsState(query),
    };
  }

  if (
    view === "repo" &&
    parts.length === 4 &&
    categoryPart &&
    parts[2] &&
    parts[3]
  ) {
    try {
      return {
        view: "repo",
        category: categoryOf(categoryPart),
        owner: decodeURIComponent(parts[2]),
        name: decodeURIComponent(parts[3]),
      };
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
  }

  return fallback;
}

export function buildOverviewHash(category) {
  return `#/overview/${categoryOf(category)}`;
}

export function buildMethodHash() {
  return "#/method";
}

export function buildRankingsHash(category, state = {}) {
  const parsed = parseRankingsState(state);
  const params = new URLSearchParams();
  if (parsed.q) params.set("q", parsed.q);
  if (parsed.lang) params.set("lang", parsed.lang);
  if (parsed.sort !== "heat") params.set("sort", parsed.sort);
  if (parsed.dir !== "desc") params.set("dir", parsed.dir);
  if (parsed.page > 1) params.set("page", String(parsed.page));

  const query = params.toString();
  return `#/rankings/${categoryOf(category)}${query ? `?${query}` : ""}`;
}

export function buildRepoHash(category, owner, name) {
  if (!owner || !name) return buildOverviewHash(category);
  return `#/repo/${categoryOf(category)}/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(name)}`;
}
