import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ZH, translateFor } from "../../assets/js/i18n.mjs";
import {
  formatAgeDays,
  formatDateKey,
  formatDateTimeUtc,
  formatRelative,
} from "../../assets/js/format.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("Chinese translation and interpolation", () => {
  assert.equal(translateFor("zh", "Overview"), "总览");
  assert.equal(
    translateFor("zh", "Snapshot {date}", { date: "2026年12月8日" }),
    "快照 2026年12月8日"
  );
  assert.equal(translateFor("en", "Overview"), "Overview");
  assert.equal(translateFor("zh", "missing-key"), "missing-key");
});

test("all literal t() and shell keys have Chinese entries", () => {
  const files = [
    ...fs
      .readdirSync(path.join(root, "assets/js"))
      .filter((name) => name.endsWith(".mjs"))
      .map((name) => path.join(root, "assets/js", name)),
    ...fs
      .readdirSync(path.join(root, "assets/js/views"))
      .filter((name) => name.endsWith(".mjs"))
      .map((name) => path.join(root, "assets/js/views", name)),
  ];
  const keys = new Set();
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) {
      keys.add(match[1].replace(/\\"/g, '"'));
    }
    for (const match of source.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
      keys.add(match[1]);
    }
  }
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  for (const match of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) {
    keys.add(match[1]);
  }

  const missing = [...keys]
    .filter((key) => !Object.prototype.hasOwnProperty.call(ZH, key))
    .sort();
  assert.deepEqual(missing, []);
});

test("Chinese date, age and relative time formatting", () => {
  assert.equal(formatDateKey("20261208", "zh"), "2026年12月8日");
  assert.equal(
    formatDateTimeUtc("2026-12-08T16:04:00Z", "zh"),
    "2026年12月8日 16:04 UTC"
  );
  assert.equal(formatAgeDays(1, "zh"), "1 天");
  assert.equal(formatAgeDays(0, "zh"), "今天");

  const now = Date.UTC(2026, 11, 8, 12, 0, 0);
  const iso = (minutesAgo) =>
    new Date(now - minutesAgo * 60_000).toISOString();
  assert.equal(formatRelative(iso(0), now, "zh"), "刚刚");
  assert.equal(formatRelative(iso(180), now, "zh"), "3小时前");
  assert.equal(formatRelative(iso(2880), now, "zh"), "2天前");
  assert.equal(formatRelative(iso(120 * 1440), now, "zh"), "4个月前");
  assert.equal(formatRelative(iso(730 * 1440), now, "zh"), "2年前");
});
