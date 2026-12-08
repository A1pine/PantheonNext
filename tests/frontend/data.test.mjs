import test from "node:test";
import assert from "node:assert/strict";

import {
  createDataClient,
  parseManifest,
} from "../../assets/js/data.mjs";

const ROOT = "http://test.local/PantheonNext/";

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
  {
    repo: "org/current",
    calculated_at: "20261208",
    heat_1d: 1,
    heat_3d: 1,
    heat_7d: 1,
    total_heat: 1,
  },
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
  assert.equal(parsed.categories.science.valid, true);
  assert.equal(parsed.categories.general.valid, true);
  assert.equal(parseManifest({ version: 2 }), null);
  assert.equal(parseManifest(null), null);
});

test("a malformed category does not suppress the snapshot fallback", async () => {
  const broken = {
    version: 1,
    categories: {
      science: { dates: "not-a-list", files: {} },
      general: { dates: [], files: {} },
    },
  };
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": broken,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");
});

test("a category with dates but no valid files also falls back", async () => {
  const broken = {
    version: 1,
    categories: {
      science: { dates: ["20261208"], files: {} },
      general: { dates: [], files: {} },
    },
  };
  const arrayFiles = {
    version: 1,
    categories: {
      science: { dates: [], files: [] },
      general: { dates: [], files: {} },
    },
  };
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": broken,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");

  const arrayClient = createDataClient({
    baseUrl: ROOT,
    fetchImpl: createServer({
      "/PantheonNext/status/index.json": arrayFiles,
      "/PantheonNext/scores/science_heat.json": heatRows,
      "/PantheonNext/status/science_20261208.json": currentRows,
    }).fetchImpl,
    now: fixedNow,
  });
  assert.equal((await arrayClient.bundle("science")).date, "20261208");
});

test("bundle follows the manifest first and caches requests", async () => {
  const { calls, fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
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
    "/PantheonNext/status/index.json": three,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
    "/PantheonNext/status/science_20261206.json": [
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
    "/PantheonNext/scores/science_heat.json": [
      { repo: "org/current", calculated_at: "20261208", total_heat: 1 },
    ],
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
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
    calls.includes("/PantheonNext/status/science_20261206.json"),
    false
  );
});

test("a stale heat date does not take priority over a newer snapshot", async () => {
  const { calls, fetchImpl } = createServer({
    "/PantheonNext/scores/science_heat.json": [
      { repo: "org/current", calculated_at: "20261201", total_heat: 1 },
    ],
    "/PantheonNext/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261208");
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261201.json"),
    false
  );
});

test("a valid manifest with no dates does not probe guessed snapshots", async () => {
  const emptyManifest = {
    version: 1,
    generated_at: "2026-12-08T16:00:00Z",
    categories: {
      science: { dates: [], files: {} },
      general: { dates: [], files: {} },
    },
  };
  const { calls, fetchImpl } = createServer({
    "/PantheonNext/status/index.json": emptyManifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  await assert.rejects(
    client.latest("science"),
    (error) => error.code === "missing"
  );
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261208.json"),
    false
  );
});

test("scores from another date are not merged into the current snapshot", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": [
      { ...heatRows[0], calculated_at: "20261207" },
    ],
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.heatDate, "20261207");
  assert.deepEqual(bundle.heatRows, []);
});

test("series falls back to older snapshots when the manifest is missing", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/scores/science_heat.json": [
      { repo: "org/current", calculated_at: "20261208", total_heat: 1 },
    ],
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
    "/PantheonNext/status/science_20261206.json": [
      { name: "org/current", stars: 7 },
    ],
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science", { withSeries: true });
  assert.deepEqual(
    bundle.series.map((entry) => entry.date),
    ["20261206", "20261207", "20261208"]
  );
});

test("series trusts a complete manifest that only lists the latest snapshot", async () => {
  const latestOnly = {
    ...manifest,
    categories: {
      ...manifest.categories,
      science: {
        dates: ["20261208"],
        files: { "20261208": "science_20261208.json" },
      },
    },
  };
  const { calls, fetchImpl } = createServer({
    "/PantheonNext/status/index.json": latestOnly,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  assert.deepEqual(
    (await client.series("science")).map((entry) => entry.date),
    ["20261208"]
  );
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261207.json"),
    false
  );
});

test("a JSON null snapshot is reported as a parse error, not missing data", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": null,
    "/PantheonNext/status/science_20261207.json": null,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  await assert.rejects(
    client.latest("science"),
    (error) => error.code === "parse"
  );
});

test("a manifest-listed previous snapshot that 404s is surfaced", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.previousDate, null);
  assert.equal(bundle.previousError.code, "missing");
});

test("a failed previous snapshot is surfaced instead of looking empty", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261208.json": currentRows,
    "/PantheonNext/status/science_20261207.json": () =>
      jsonResponse({ error: "boom" }, 500),
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.previousDate, null);
  assert.equal(bundle.previousRows.length, 0);
  assert.equal(bundle.previousError.code, "http");
});

test("heat newer than the selected snapshot is withheld", async () => {
  const { fetchImpl } = createServer({
    "/PantheonNext/status/index.json": manifest,
    "/PantheonNext/scores/science_heat.json": heatRows,
    "/PantheonNext/status/science_20261207.json": previousRows,
  });
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  const bundle = await client.bundle("science");
  assert.equal(bundle.date, "20261207");
  assert.equal(bundle.heatDate, "20261208");
  assert.deepEqual(bundle.heatRows, []);
});

test("an aborted bundle stops before loading previous snapshots", async () => {
  let releaseManifest;
  const calls = [];
  const fetchImpl = (url) => {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path.endsWith("index.json")) {
      return new Promise((resolve) => {
        releaseManifest = () => resolve(jsonResponse(manifest));
      });
    }
    if (path.endsWith("science_heat.json")) {
      return Promise.resolve(jsonResponse(heatRows));
    }
    if (path.endsWith("science_20261208.json")) {
      return Promise.resolve(jsonResponse(currentRows));
    }
    return Promise.resolve(jsonResponse(previousRows));
  };
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });
  const controller = new AbortController();
  const waiting = client.bundle("science", {
    signal: controller.signal,
    withPrevious: true,
  });

  controller.abort();
  releaseManifest();
  await assert.rejects(
    waiting,
    (error) => error.name === "AbortError"
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261207.json"),
    false
  );
});

test("fully missing data probes at most three latest and three previous dates", async () => {
  const { calls, fetchImpl } = createServer({
    "/PantheonNext/status/science_20261208.json": currentRows,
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
    "/PantheonNext/status/science_20261208.json",
    "/PantheonNext/status/science_20261207.json",
    "/PantheonNext/status/science_20261206.json",
    "/PantheonNext/status/science_20261205.json",
  ]);
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261204.json"),
    false
  );
});

test("aborting one caller leaves the shared request alive for another", async () => {
  const pending = [];
  const fetchImpl = () => {
    if (pending.length < 2) {
      return new Promise((resolve) => {
        pending.push(() => resolve(jsonResponse(null, 404)));
      });
    }
    return Promise.resolve(jsonResponse(null, 404));
  };
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });
  const first = new AbortController();
  const second = new AbortController();
  const waitingFirst = client.latest("science", { signal: first.signal });
  const waitingSecond = client.latest("science", { signal: second.signal });

  first.abort();
  const rejection = assert.rejects(
    waitingFirst,
    (error) => error.name === "AbortError"
  );
  for (const release of pending) release();
  await rejection;
  await assert.rejects(
    waitingSecond,
    (error) => error.code === "missing"
  );
});

test("abort during a previous probe stops further historical requests", async () => {
  const calls = [];
  const controller = new AbortController();
  const fetchImpl = (url) => {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path.endsWith("index.json")) {
      return Promise.resolve(jsonResponse(null, 404));
    }
    if (path.endsWith("science_heat.json")) {
      return Promise.resolve(jsonResponse(heatRows));
    }
    if (path.endsWith("science_20261208.json")) {
      return Promise.resolve(jsonResponse(currentRows));
    }
    if (path.endsWith("science_20261207.json")) {
      controller.abort();
      return Promise.resolve(jsonResponse(null, 404));
    }
    return Promise.resolve(jsonResponse(null, 404));
  };
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl,
    now: fixedNow,
  });

  await assert.rejects(
    client.series("science", { signal: controller.signal }),
    (error) => error.name === "AbortError"
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261206.json"),
    false
  );
  assert.equal(
    calls.includes("/PantheonNext/status/science_20261205.json"),
    false
  );
});

test("an already-aborted caller does not start requests", async () => {
  let requests = 0;
  const client = createDataClient({
    baseUrl: ROOT,
    fetchImpl: async () => {
      requests += 1;
      return jsonResponse(null, 404);
    },
    now: fixedNow,
  });

  await assert.rejects(
    client.latest("science", { signal: AbortSignal.abort() }),
    (error) => error.name === "AbortError"
  );
  assert.equal(requests, 0);
});
