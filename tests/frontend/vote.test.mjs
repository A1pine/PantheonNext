import test from "node:test";
import assert from "node:assert/strict";

import {
  VOTE_STORAGE_KEY,
  createVoteStore,
  parseStoredVote,
  voteMatches,
} from "../../assets/js/vote.mjs";

class MemoryStorage {
  constructor(initial = {}) {
    this.values = new Map(Object.entries(initial));
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

function fixedNow(day = 8) {
  return () => new Date(2026, 11, day, 12, 0, 0);
}

test("parseStoredVote accepts only today's well-formed vote", () => {
  const valid = JSON.stringify({
    date: "20261208",
    category: "science",
    repo: "org/project",
  });

  assert.deepEqual(parseStoredVote(valid, "20261208"), {
    date: "20261208",
    category: "science",
    repo: "org/project",
  });
  assert.equal(parseStoredVote(valid, "20261209"), null);
  assert.equal(parseStoredVote("{bad json", "20261208"), null);
  assert.equal(
    parseStoredVote(
      JSON.stringify({ date: "20261208", category: "other", repo: "org/project" }),
      "20261208"
    ),
    null
  );
  assert.equal(
    parseStoredVote(
      JSON.stringify({ date: "20261208", category: "science", repo: " " }),
      "20261208"
    ),
    null
  );
  assert.equal(parseStoredVote(null, "20261208"), null);
});

test("voteMatches ignores case and surrounding whitespace", () => {
  const vote = { date: "20261208", category: "science", repo: "Org/Project" };

  assert.equal(voteMatches(vote, "science", " org/project "), true);
  assert.equal(voteMatches(vote, "general", "org/project"), false);
  assert.equal(voteMatches(null, "science", "org/project"), false);
});

test("one vote is allowed per local day across categories", async () => {
  const storage = new MemoryStorage();
  const store = createVoteStore({ storage, now: fixedNow(8) });

  assert.equal(store.getToday(), null);
  const first = await store.vote("science", "org/one");
  assert.equal(first.ok, true);
  assert.equal(store.getToday().repo, "org/one");

  const second = await store.vote("general", "org/two");
  assert.equal(second.ok, false);
  assert.equal(second.reason, "already-voted");
  assert.equal(second.vote.repo, "org/one");
  assert.equal(store.getToday().repo, "org/one");
});

test("a new local day allows a new pick and overwrites the old one", async () => {
  const storage = new MemoryStorage();
  let day = 8;
  const store = createVoteStore({ storage, now: () => new Date(2026, 11, day, 12) });

  assert.equal((await store.vote("science", "org/one")).ok, true);
  day = 9;
  assert.equal(store.getToday(), null);
  assert.equal((await store.vote("general", "org/two")).ok, true);
  assert.equal(store.getToday().category, "general");

  const stored = JSON.parse(storage.getItem(VOTE_STORAGE_KEY));
  assert.equal(stored.date, "20261209");
  assert.equal(stored.repo, "org/two");
});

test("malformed stored data does not block today's vote", async () => {
  const storage = new MemoryStorage({ [VOTE_STORAGE_KEY]: "{broken" });
  const store = createVoteStore({ storage, now: fixedNow(8) });

  assert.equal(store.getToday(), null);
  assert.equal((await store.vote("science", "org/project")).ok, true);
});

test("missing or failing storage degrades without throwing", async () => {
  const unavailable = createVoteStore({ storage: null, now: fixedNow(8) });
  assert.equal(unavailable.getToday(), null);
  assert.equal(
    (await unavailable.vote("science", "org/project")).reason,
    "storage-unavailable"
  );

  const failing = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  const store = createVoteStore({ storage: failing, now: fixedNow(8) });
  assert.equal(store.getToday(), null);
  assert.equal(
    (await store.vote("science", "org/project")).reason,
    "storage-unavailable"
  );
});

test("vote waits for the Web Lock before touching storage", async () => {
  const storage = new MemoryStorage();
  let release = null;
  let requested = 0;
  const locks = {
    request(_name, callback) {
      requested += 1;
      return new Promise((resolve) => {
        release = () => Promise.resolve(callback()).then(resolve);
      });
    },
  };
  const store = createVoteStore({ storage, locks, now: fixedNow(8) });

  const waiting = store.vote("science", "org/project");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(requested, 1);
  assert.equal(storage.getItem(VOTE_STORAGE_KEY), null);

  release();
  const result = await waiting;
  assert.equal(result.ok, true);
  assert.equal(JSON.parse(storage.getItem(VOTE_STORAGE_KEY)).repo, "org/project");
});

test("Web Locks serializes two tabs sharing one storage", async () => {
  const storage = new MemoryStorage();
  let queue = Promise.resolve();
  const locks = {
    request(_name, callback) {
      const run = queue.then(callback, callback);
      queue = run.catch(() => {});
      return run;
    },
  };
  const firstTab = createVoteStore({ storage, locks, now: fixedNow(8) });
  const secondTab = createVoteStore({ storage, locks, now: fixedNow(8) });

  const [first, second] = await Promise.all([
    firstTab.vote("science", "org/first"),
    secondTab.vote("general", "org/second"),
  ]);

  assert.equal([first.ok, second.ok].filter(Boolean).length, 1);
  assert.equal(
    [first.reason, second.reason].filter((reason) => reason === "already-voted")
      .length,
    1
  );
  assert.equal(JSON.parse(storage.getItem(VOTE_STORAGE_KEY)).repo, "org/first");
});
