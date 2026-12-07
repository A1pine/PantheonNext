import test from "node:test";
import assert from "node:assert/strict";

import {
  createDataClient,
  parseManifest,
} from "../../assets/js/data.mjs";

const ROOT = "http://test.local/Pantheon/";

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (payload instanceof Error) throw payload;
      return payload;
    },
  };
}

function createServer(routes) {
  const calls = [];
  const fetchImpl = async (url) => {
    const pathname = new URL(url).pathname;
    calls.push(pathname);
    const handler = routes[pathname];
    if (handler === undefined) return jsonResponse(null, 404);
    return typeof handler === "function" ? handler() : jsonResponse(handler);
  };
  return { calls, fetchImpl };
}

function fixedNow() {
  return new Date(2026, 11, 8, 12, 0, 0);
}

const manifest = {
  version: 1,
  generated_at: "2026-12-08T16:00:00Z",
  categories: {
    science: {
      dates: ["20261208", "20261207"],
      files: {
        "20261208": "science_20261208.json",
        "20261207": "science_20261207.json",
      },
    },
    general: { dates: [], files: {} },
  },
};

const currentRows = [{ name: "org/current", stars: 10 }];
const previousRows = [{ name: "org/current", stars: 8 }];
const heatRows = [
  { repo: "org/current", heat_1d: 1, heat_3d: 1, heat_7d: 1, total_heat: 1 },
];

test("parseManifest validates category, date and file names", () => {
  const parsed = parseManifest({
    version: 1,
    generated_at: "2026-12-08T16:00:00Z",
    categories: {
      science: {
        dates: ["20261207", "20260230", "20261208", "20261206"],
        files: {
          "20261208": "science_20261208.json",
          "20261207": "general_20261207.json",
          "20261206": "science_20261206.json",
        },
      },
      general: { dates: [], files: {} },
    },
  });

  assert.deepEqual(parsed.categories.science.dates, ["20261208", "20261206"]);
  assert.equal(parsed.categories.science.files["20261207"], undefined);
  assert.equal(parseManifest({ version: 2 }), null);
  assert.equal(parseManifest(null), null);
});

test("bundle follows the manifest first and caches requests", async () => {
  const { calls, fetchImpl } = createServer({
    "/Pantheon/status/index.json": manifest,
    "/Pantheon/scores/science_heat.json": heatRows,
    "/Pantheon/status/science_20261208.json": currentRows,
    "/Pantheon/status/science_20261207.json": previousRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");
  assert.equal(bundle.previousDate, "20261207");
  assert.deepEqual(bundle.previousRows, previousRows);
  assert.deepEqual(bundle.heatRows, heatRows);
  assert.equal(calls.length, 4);
  assert.equal(
    calls.some((path) => path.includes("science_20261206")),
    false
  );

  await client.bundle("science");
  assert.equal(calls.length, 4);
});

test("series loads manifest dates in ascending order and honours the limit", async () => {
  const three = {
    ...manifest,
    categories: {
      ...manifest.categories,
      science: {
        dates: ["20261208", "20261207", "20261206"],
        files: {
          "20261208": "science_20261208.json",
          "20261207": "science_20261207.json",
          "20261206": "science_20261206.json",
        },
      },
    },
  };
  const { fetchImpl } = createServer({
    "/Pantheon/status/index.json": three,
    "/Pantheon/scores/science_heat.json": heatRows,
    "/Pantheon/status/science_20261208.json": currentRows,
    "/Pantheon/status/science_20261207.json": previousRows,
    "/Pantheon/status/science_20261206.json": [
      { name: "org/current", stars: 7 },
    ],
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  assert.deepEqual(
    (await client.series("science")).map((entry) => entry.date),
    ["20261206", "20261207", "20261208"]
  );
  assert.deepEqual(
    (await client.series("science", { limit: 2 })).map((entry) => entry.date),
    ["20261207", "20261208"]
  );
});

test("missing manifest falls back to the heat date and bounded previous probes", async () => {
  const { calls, fetchImpl } = createServer({
    "/Pantheon/scores/science_heat.json": [
      { repo: "org/current", calculated_at: "20261208", total_heat: 1 },
    ],
    "/Pantheon/status/science_20261208.json": currentRows,
    "/Pantheon/status/science_20261207.json": previousRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");
  assert.equal(bundle.previousDate, "20261207");
  assert.equal(
    calls.filter((path) => path.endsWith("index.json")).length,
    1
  );
  assert.equal(
    calls.includes("/Pantheon/status/science_20261206.json"),
    false
  );
});

test("fully missing data probes at most three latest and three previous dates", async () => {
  const { calls, fetchImpl } = createServer({
    "/Pantheon/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");
  assert.equal(bundle.previousDate, null);
  const snapshotCalls = calls.filter((path) => path.includes("/status/science_"));
  assert.deepEqual(snapshotCalls, [
    "/Pantheon/status/science_20261208.json",
    "/Pantheon/status/science_20261207.json",
    "/Pantheon/status/science_20261206.json",
    "/Pantheon/status/science_20261205.json",
  ]);
  assert.equal(
    calls.includes("/Pantheon/status/science_20261204.json"),
    false
  );
});

test("aborts propagate without being converted into fallback data", async () => {
  const fetchImpl = async () => {
    throw new DOMException("Aborted", "AbortError");
  };
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });
  const controller = new AbortController();

  await assert.rejects(
    client.latest("science", { signal: controller.signal }),
    (error) => error.name === "AbortError"
  );
});
