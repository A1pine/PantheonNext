import test from "node:test";
import assert from "node:assert/strict";

import {
  daysBetweenKeys,
  formatAgeDays,
  formatCompact,
  formatCount,
  formatDateKey,
  formatDateTimeUtc,
  formatPercent,
  formatRelative,
  formatScore,
  formatSigned,
  shiftDateKey,
  todayKey,
} from "../../assets/js/format.mjs";

const missingValues = [null, undefined, "", " ", false, NaN, Infinity, "bad"];

test("formatCompact shows readable magnitudes", () => {
  assert.equal(formatCompact(999), "999");
  assert.equal(formatCompact(1200), "1.2K");
  assert.equal(formatCompact(101581), "101.6K");
  assert.equal(formatCompact(1234567), "1.23M");
  assert.equal(formatCompact(-1234567), "−1.23M");
  for (const value of missingValues) assert.equal(formatCompact(value), "—");
});

test("formatScore always keeps one decimal", () => {
  assert.equal(formatScore(4), "4.0");
  assert.equal(formatScore(48.93), "48.9");
  for (const value of missingValues) assert.equal(formatScore(value), "—");
});

test("formatSigned uses a real minus sign and handles zero", () => {
  assert.equal(formatSigned(1200), "+1.2K");
  assert.equal(formatSigned(-42), "−42");
  assert.equal(formatSigned(-0), "0");
  assert.equal(formatSigned(0), "0");
  for (const value of missingValues) assert.equal(formatSigned(value), "—");
});

test("formatCount, formatPercent and formatAgeDays handle nulls", () => {
  assert.equal(formatCount(1234567), "1,234,567");
  assert.equal(formatPercent(0.489), "49%");
  assert.equal(formatAgeDays(0), "today");
  assert.equal(formatAgeDays(1), "1 day old");
  assert.equal(formatAgeDays(5), "5 days old");
  for (const value of missingValues) {
    assert.equal(formatCount(value), "—");
    assert.equal(formatPercent(value), "—");
    assert.equal(formatAgeDays(value), "—");
  }
});

test("formatDateKey reads YYYYMMDD as a UTC calendar date", () => {
  assert.equal(formatDateKey("20240229"), "29 Feb 2024");
  assert.equal(formatDateKey("20261208"), "08 Dec 2026");
  assert.equal(formatDateKey("20260229"), "—");
});

test("formatDateTimeUtc normalizes offsets and rejects impossible dates", () => {
  assert.equal(
    formatDateTimeUtc("2026-12-09T00:04:00+08:00"),
    "08 Dec 2026, 16:04 UTC"
  );
  assert.equal(formatDateTimeUtc("2026-02-30T12:00:00Z"), "Unknown");
  assert.equal(formatDateTimeUtc("not-a-date"), "Unknown");
  assert.equal(formatDateTimeUtc(null), "Unknown");
});

test("daysBetweenKeys validates calendar dates", () => {
  assert.equal(daysBetweenKeys("20240228", "20240301"), 2);
  assert.equal(daysBetweenKeys("20240311", "20240309"), -2);
  assert.equal(daysBetweenKeys("20260229", "20260301"), null);
  assert.equal(daysBetweenKeys("bad", "20260301"), null);
});

test("formatRelative switches units and direction", () => {
  const now = Date.UTC(2026, 11, 8, 12, 0, 0);
  const iso = (minutesAgo) =>
    new Date(now - minutesAgo * 60_000).toISOString();

  assert.equal(formatRelative(iso(0), now), "just now");
  assert.equal(formatRelative(iso(1), now), "1m ago");
  assert.equal(formatRelative(iso(180), now), "3h ago");
  assert.equal(formatRelative(iso(2880), now), "2d ago");
  assert.equal(formatRelative(iso(120 * 1440), now), "4mo ago");
  assert.equal(formatRelative(iso(730 * 1440), now), "2y ago");
  assert.equal(formatRelative(new Date(now + 120 * 60_000).toISOString(), now), "in 2h");
  assert.equal(formatRelative("not-a-date", now), "Unknown");
  assert.equal(formatRelative("2026-02-30T12:00:00Z", now), "Unknown");
  assert.equal(formatRelative(null, now), "Unknown");
});

test("shiftDateKey moves across month and year boundaries", () => {
  assert.equal(shiftDateKey("20261208", -7), "20261201");
  assert.equal(shiftDateKey("20260101", -1), "20251231");
  assert.equal(shiftDateKey("20240229", 1), "20240301");
  assert.equal(shiftDateKey("bad", 1), null);
  assert.equal(shiftDateKey("20240101", "nope"), null);
});

test("todayKey uses the local calendar date", () => {
  assert.equal(todayKey(new Date(2026, 11, 8, 23, 30)), "20261208");
  assert.equal(todayKey(new Date(2026, 0, 1, 0, 1)), "20260101");
});
