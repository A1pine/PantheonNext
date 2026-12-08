/**
 * Pure formatting helpers shared by the dashboard views and Node tests.
 * No DOM or network access.
 */

const MINUS = "−";
const DAY_MS = 86_400_000;

function toNumber(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function trimFixed(value, digits) {
  return value
    .toFixed(digits)
    .replace(/\.0+$/, "")
    .replace(/(\.\d*?)0+$/, "$1");
}

function compactBody(absolute) {
  if (absolute >= 1e9) return `${trimFixed(absolute / 1e9, 2)}B`;
  if (absolute >= 1e6) return `${trimFixed(absolute / 1e6, 2)}M`;
  if (absolute >= 1e3) return `${trimFixed(absolute / 1e3, 1)}K`;
  return trimFixed(absolute, absolute < 10 ? 1 : 0);
}

export function formatCompact(value) {
  const number = toNumber(value);
  if (number === null) return "—";
  return `${number < 0 ? MINUS : ""}${compactBody(Math.abs(number))}`;
}

export function formatScore(value) {
  const number = toNumber(value);
  return number === null ? "—" : number.toFixed(1);
}

export function formatSigned(value) {
  const number = toNumber(value);
  if (number === null) return "—";
  if (number === 0) return "0";
  const sign = number > 0 ? "+" : MINUS;
  return `${sign}${compactBody(Math.abs(number))}`;
}

const countFormatter = new Intl.NumberFormat("en-US");

export function formatCount(value) {
  const number = toNumber(value);
  return number === null ? "—" : countFormatter.format(number);
}

export function formatPercent(value) {
  const number = toNumber(value);
  return number === null ? "—" : `${Math.round(number * 100)}%`;
}

export function parseDateKey(key) {
  if (typeof key !== "string" || !/^\d{8}$/.test(key)) return null;
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(4, 6));
  const day = Number(key.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

const dateKeyFormatters = new Map();
const dateTimeFormatters = new Map();

function dateKeyFormatter(locale) {
  const key = locale === "zh" ? "zh-CN" : "en-GB";
  if (!dateKeyFormatters.has(key)) {
    dateKeyFormatters.set(
      key,
      new Intl.DateTimeFormat(key, {
        day: locale === "zh" ? "numeric" : "2-digit",
        month: locale === "zh" ? "long" : "short",
        year: "numeric",
        timeZone: "UTC",
      })
    );
  }
  return dateKeyFormatters.get(key);
}

function dateTimeFormatter(locale) {
  const key = locale === "zh" ? "zh-CN" : "en-GB";
  if (!dateTimeFormatters.has(key)) {
    dateTimeFormatters.set(
      key,
      new Intl.DateTimeFormat(key, {
        day: locale === "zh" ? "numeric" : "2-digit",
        month: locale === "zh" ? "long" : "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
      })
    );
  }
  return dateTimeFormatters.get(key);
}

export function formatDateKey(key, locale = "en") {
  const date = parseDateKey(key);
  return date === null ? "—" : dateKeyFormatter(locale).format(date);
}

function hasValidCalendarPrefix(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match === null) return false;
  return parseDateKey(`${match[1]}${match[2]}${match[3]}`) !== null;
}

export function formatDateTimeUtc(value, locale = "en") {
  if (typeof value !== "string" || !hasValidCalendarPrefix(value)) {
    return locale === "zh" ? "未知" : "Unknown";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return locale === "zh" ? "未知" : "Unknown";
  }
  return `${dateTimeFormatter(locale).format(date)} UTC`;
}

export function todayKey(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function daysBetweenKeys(earlier, later) {
  const start = parseDateKey(earlier);
  const end = parseDateKey(later);
  if (start === null || end === null) return null;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

export function shiftDateKey(key, offset) {
  const date = parseDateKey(key);
  const amount = Number(offset);
  if (date === null || !Number.isFinite(amount)) return null;
  date.setUTCDate(date.getUTCDate() + Math.trunc(amount));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function formatAgeDays(days, locale = "en") {
  const number = toNumber(days);
  if (number === null) return "—";
  if (locale === "zh") {
    if (number <= 0) return "今天";
    return `${Math.round(number)} 天`;
  }
  if (number <= 0) return "today";
  if (number === 1) return "1 day old";
  return `${Math.round(number)} days old`;
}

export function formatRelative(value, now = Date.now(), locale = "en") {
  if (typeof value !== "string" || !hasValidCalendarPrefix(value)) {
    return locale === "zh" ? "未知" : "Unknown";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return locale === "zh" ? "未知" : "Unknown";
  }

  const nowMs = now instanceof Date ? now.getTime() : now;
  const deltaMs = date.getTime() - nowMs;
  const future = deltaMs > 0;
  const absolute = Math.abs(deltaMs);

  if (absolute < 60_000) return locale === "zh" ? "刚刚" : "just now";

  let amount;
  let unit;
  if (absolute < 3_600_000) {
    amount = Math.round(absolute / 60_000);
    unit = "m";
  } else if (absolute < DAY_MS) {
    amount = Math.round(absolute / 3_600_000);
    unit = "h";
  } else if (absolute < 30 * DAY_MS) {
    amount = Math.round(absolute / DAY_MS);
    unit = "d";
  } else if (absolute < 365 * DAY_MS) {
    amount = Math.round(absolute / (30 * DAY_MS));
    unit = "mo";
  } else {
    amount = Math.round(absolute / (365 * DAY_MS));
    unit = "y";
  }

  if (locale === "zh") {
    const zhUnit =
      unit === "m" ? "分钟" : unit === "h" ? "小时" : unit === "d" ? "天" : unit === "mo" ? "个月" : "年";
    return future ? `${amount}${zhUnit}后` : `${amount}${zhUnit}前`;
  }
  return future ? `in ${amount}${unit}` : `${amount}${unit} ago`;
}
