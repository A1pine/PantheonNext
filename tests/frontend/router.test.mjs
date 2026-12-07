import test from "node:test";
import assert from "node:assert/strict";

import {
  buildMethodHash,
  buildOverviewHash,
  buildRankingsHash,
  buildRepoHash,
  parseHash,
  parseRankingsState,
} from "../../assets/js/router.mjs";

test("parseHash falls back safely for empty and malformed routes", () => {
  const fallback = { view: "overview", category: "science" };
  assert.deepEqual(parseHash(""), fallback);
  assert.deepEqual(parseHash(null), fallback);
  assert.deepEqual(parseHash("#/"), fallback);
  assert.deepEqual(parseHash("#/overview"), fallback);
  assert.deepEqual(parseHash("#/overview/unknown"), fallback);
  assert.deepEqual(parseHash("#/rankings/extra/path"), fallback);
  assert.deepEqual(parseHash("#/repo/general/a"), fallback);
  assert.deepEqual(parseHash("#/repo/general/%FF/b"), fallback);
});

test("parseHash recognizes the four views", () => {
  assert.deepEqual(parseHash("#/method"), { view: "method" });
  assert.deepEqual(parseHash("#/overview/general"), {
    view: "overview",
    category: "general",
  });
  assert.deepEqual(parseHash("#/repo/general/owner/repo"), {
    view: "repo",
    category: "general",
    owner: "owner",
    name: "repo",
  });
});

test("rankings state is whitelisted and clamped", () => {
  assert.deepEqual(parseRankingsState("?sort=unknown&dir=up&page=0"), {
    q: "",
    lang: "",
    sort: "heat",
    dir: "desc",
    page: 1,
  });
  assert.deepEqual(
    parseRankingsState(
      "?q=x&lang=Python&sort=deltaStars&dir=asc&page=2"
    ),
    {
      q: "x",
      lang: "Python",
      sort: "deltaStars",
      dir: "asc",
      page: 2,
    }
  );
  assert.equal(
    parseRankingsState("?page=9007199254740992").page,
    1
  );
});

test("rankings hash omits defaults and round-trips values", () => {
  assert.equal(buildRankingsHash("science", {}), "#/rankings/science");
  const state = {
    q: " a+b & who? #项目 ",
    lang: "C++",
    sort: "stars",
    dir: "asc",
    page: 3,
  };
  const hash = buildRankingsHash("general", state);
  assert.match(hash, /^#\/rankings\/general\?/);
  const parsed = parseHash(hash);
  assert.deepEqual(parsed, {
    view: "rankings",
    category: "general",
    state,
  });
});

test("overview and repository links are encoded", () => {
  assert.equal(buildOverviewHash("general"), "#/overview/general");
  assert.equal(buildOverviewHash("unknown"), "#/overview/science");
  assert.equal(buildMethodHash(), "#/method");
  assert.equal(
    buildRepoHash("science", "owner.name", "repo-name_2"),
    "#/repo/science/owner.name/repo-name_2"
  );
  assert.equal(
    buildRepoHash("science", "org/name", "repo?x"),
    "#/repo/science/org%2Fname/repo%3Fx"
  );
  assert.deepEqual(parseHash(buildRepoHash("science", "org/name", "repo?x")), {
    view: "repo",
    category: "science",
    owner: "org/name",
    name: "repo?x",
  });
  assert.equal(buildRepoHash("science", "", "repo"), "#/overview/science");
});
