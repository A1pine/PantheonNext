/**
 * A deliberately local "today's pick": one repository per local calendar day,
 * stored only in this browser. It never participates in heat or rankings.
 */

import { todayKey } from "./format.mjs";

export const VOTE_STORAGE_KEY = ["pantheon", "pick", "v1"].join(".");
export const VOTE_CHANGE_EVENT = "pantheon-vote-change";
const CATEGORIES = new Set(["science", "general"]);

function normalizeRepo(repo) {
  return typeof repo === "string" ? repo.trim().toLowerCase() : "";
}

export function parseStoredVote(raw, today) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  if (value.date !== today) return null;
  if (!CATEGORIES.has(value.category)) return null;
  if (typeof value.repo !== "string" || !value.repo.trim()) return null;
  return {
    date: value.date,
    category: value.category,
    repo: value.repo.trim(),
  };
}

export function voteMatches(vote, category, repo) {
  return Boolean(
    vote &&
      vote.category === category &&
      normalizeRepo(vote.repo) === normalizeRepo(repo)
  );
}

export function createVoteStore({
  storage,
  locks,
  now = () => new Date(),
} = {}) {
  function getStorage() {
    if (storage !== undefined) return storage;
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }

  function getLocks() {
    if (locks !== undefined) return locks;
    try {
      return globalThis.navigator?.locks || null;
    } catch {
      return null;
    }
  }

  function read(storageValue, today) {
    try {
      return parseStoredVote(storageValue.getItem(VOTE_STORAGE_KEY), today);
    } catch {
      return null;
    }
  }

  return {
    getToday() {
      const storageValue = getStorage();
      if (!storageValue) return null;
      return read(storageValue, todayKey(now()));
    },

    async vote(category, repo) {
      const perform = () => {
        const storageValue = getStorage();
        if (!storageValue) {
          return { ok: false, reason: "storage-unavailable", vote: null };
        }

        const today = todayKey(now());
        const existing = read(storageValue, today);
        if (existing) {
          return { ok: false, reason: "already-voted", vote: existing };
        }

        const vote = {
          date: today,
          category,
          repo: String(repo).trim(),
        };
        try {
          storageValue.setItem(VOTE_STORAGE_KEY, JSON.stringify(vote));
        } catch {
          return { ok: false, reason: "storage-unavailable", vote: null };
        }
        return { ok: true, reason: null, vote };
      };

      const lockManager = getLocks();
      if (lockManager?.request) {
        try {
          return await lockManager.request("pantheon.daily-pick", perform);
        } catch {
          // Lock support can be unavailable despite the API existing; the
          // read-then-write fallback is still better than blocking voting.
          return perform();
        }
      }
      return perform();
    },
  };
}

export const voteStore = createVoteStore();
