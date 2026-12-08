/**
 * Small DOM helpers and shared interface pieces.  Views compose these rather
 * than duplicating markup or using innerHTML with data values.
 */

import { formatSigned } from "./format.mjs";
import { categoryLabel, localizedDate, t } from "./i18n.mjs";
import {
  buildOverviewHash,
  buildRankingsHash,
  buildRepoHash,
} from "./router.mjs";

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attributes || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "style") {
      for (const [property, propertyValue] of Object.entries(value)) {
        if (property.startsWith("--")) {
          node.style.setProperty(property, propertyValue);
        } else {
          node.style[property] = propertyValue;
        }
      }
    } else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  }

  appendChildren(node, children);
  return node;
}

export function svgEl(tag, attributes = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes || {})) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(key, String(value));
  }
  appendChildren(node, children);
  return node;
}

function appendChildren(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) node.append(child);
    else node.append(document.createTextNode(String(child)));
  }
}

export function clear(node) {
  node.replaceChildren();
}

export function iconSearch() {
  return svgEl(
    "svg",
    { viewBox: "0 0 24 24", "aria-hidden": "true" },
    svgEl("circle", { cx: "11", cy: "11", r: "7" }),
    svgEl("path", { d: "m16 16 4 4" })
  );
}

export function iconExternal() {
  return svgEl(
    "svg",
    { viewBox: "0 0 24 24", "aria-hidden": "true", width: "14", height: "14" },
    svgEl("path", { d: "M7 17 17 7M9 7h8v8" })
  );
}

export function iconChevron(direction = "right") {
  return svgEl(
    "svg",
    { viewBox: "0 0 24 24", "aria-hidden": "true", width: "14", height: "14" },
    svgEl("path", {
      d: direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6",
    })
  );
}

export function categoryTabs(view, category) {
  const items = [
    ["science", categoryLabel("science")],
    ["general", categoryLabel("general")],
  ];
  return el(
    "nav",
    { class: "category-tabs", "aria-label": t("Category") },
    ...items.map(([key, label]) =>
      el(
        "a",
        {
          class: "category-tab",
          href:
            view === "rankings"
              ? buildRankingsHash(key)
              : buildOverviewHash(key),
          "aria-current": key === category ? "page" : null,
        },
        label
      )
    )
  );
}

export function setSnapshotChip(date) {
  const chip = document.querySelector('[data-role="snapshot"]');
  if (!chip) return;
  if (!date) {
    chip.hidden = true;
    chip.textContent = "";
    return;
  }
  chip.hidden = false;
  chip.textContent = t("Snapshot {date}", { date: localizedDate(date) });
}

export function setActiveNav(view, category) {
  const active = view === "repo" ? "rankings" : view;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  const overview = document.querySelector('[data-nav="overview"]');
  const rankings = document.querySelector('[data-nav="rankings"]');
  if (overview) overview.href = buildOverviewHash(category);
  if (rankings) rankings.href = buildRankingsHash(category);
  const wordmark = document.querySelector(".wordmark");
  if (wordmark) wordmark.href = buildOverviewHash(category);
}

export function setDocumentTitle(title) {
  document.title = `${title} — PantheonNext`;
}

export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "auto" });
}

export function pageHead({ eyebrow, title, lede, actions }) {
  return el(
    "header",
    { class: "page-head" },
    el("p", { class: "eyebrow", text: eyebrow }),
    el("h1", { class: "page-title" }, ...title),
    lede ? el("p", { class: "page-lede", text: lede }) : null,
    actions || null
  );
}

export function sectionHead(title, meta) {
  return el(
    "div",
    { class: "section-head" },
    el("h2", { class: "section-title", text: title }),
    meta ? el("p", { class: "section-meta", text: meta }) : null
  );
}

export function emptyBlock({ label, title, body }) {
  return el(
    "div",
    { class: "empty-block" },
    label ? el("p", { class: "empty-label", text: label }) : null,
    el("p", { class: "empty-title", text: title }),
    body ? el("p", { class: "empty-body", text: body }) : null
  );
}

export function notice(...content) {
  return el("p", { class: "notice" }, ...content);
}

export function errorBlock({ title, body, onRetry }) {
  const actions = el("div", { class: "error-actions" });
  if (onRetry) {
    actions.append(
      el(
        "button",
        { class: "button button-primary", type: "button", onClick: onRetry },
        t("Try again")
      )
    );
  }
  actions.append(
    el(
      "a",
      {
        class: "button",
        href: "https://github.com/A1pine/PantheonNext#quick-start",
        target: "_blank",
        rel: "noopener noreferrer",
      },
      t("Local setup notes")
    )
  );

  return el(
    "section",
    { class: "error-block", role: "alert" },
    el("p", { class: "eyebrow", text: t("Data unavailable") }),
    el("h2", { text: title }),
    el("p", { text: body }),
    actions
  );
}

export function repoHref(row, category) {
  const parts = String(row.name).split("/");
  const owner = parts.shift() || "";
  const name = parts.join("/") || row.name;
  return buildRepoHash(category, owner, name);
}

export function repoLink(row, category, className = "project-link") {
  const parts = String(row.name).split("/");
  const owner = parts.shift() || "";
  const name = parts.join("/") || row.name;
  return el(
    "a",
    { class: className, href: repoHref(row, category) },
    owner ? el("span", { class: "owner", text: `${owner}/` }) : null,
    el("span", { class: "repo", text: name })
  );
}

export function repoTextLink(row, category, className = "recent-name") {
  return el(
    "a",
    { class: className, href: repoHref(row, category), title: row.name },
    row.name
  );
}

export function languageCell(row) {
  return el(
    "span",
    { class: "language-cell" },
    el("span", {
      class: "language-dot",
      "aria-hidden": "true",
      style: { backgroundColor: row.languageColor || "var(--line-strong)" },
    }),
    row.language || t("Unknown")
  );
}

export function deltaSpan(value, className = "delta") {
  const tone =
    typeof value === "number" && value > 0
      ? " positive"
      : typeof value === "number" && value < 0
        ? " negative"
        : " muted";
  return el("span", { class: `${className}${tone}` }, formatSigned(value));
}

export function microBar(value, max) {
  const ratio =
    typeof value === "number" && typeof max === "number" && max > 0
      ? Math.max(0, Math.min(1, value / max))
      : 0;
  return el(
    "span",
    { class: "micro-bar", "aria-hidden": "true" },
    el("span", { style: { "--w": `${ratio * 100}%` } })
  );
}

export function heatCell(row) {
  if (!row.heat || row.heat.total === null || row.heat.total === undefined) {
    return el("span", { class: "muted", text: t("Not scored") });
  }
  return el(
    "span",
    { class: "heat-cell" },
    el("span", { class: "mono", text: row.heat.total.toFixed(1) }),
    microBar(row.heat.total, 100)
  );
}

export function overviewSkeleton() {
  return el(
    "div",
    { "aria-hidden": "true" },
    el(
      "section",
      { class: "masthead" },
      el("div", { class: "skeleton skeleton-line", style: { width: "140px" } }),
      el("div", { class: "skeleton skeleton-title" }),
      el("div", {
        class: "skeleton skeleton-line skeleton-lede",
        style: { height: "18px" },
      }),
      el("div", {
        class: "skeleton skeleton-line skeleton-lede",
        style: { width: "42%", height: "18px" },
      })
    ),
    el(
      "div",
      { class: "skeleton-strip" },
      ...Array.from({ length: 4 }, () =>
        el("div", { class: "skeleton skeleton-block", style: { height: "74px" } })
      )
    ),
    el(
      "div",
      { class: "overview-grid" },
      el("div", { class: "skeleton skeleton-block", style: { height: "420px" } }),
      el("div", { class: "skeleton skeleton-block", style: { height: "320px" } })
    )
  );
}

export function rankingsSkeleton() {
  return el(
    "div",
    { "aria-hidden": "true" },
    el(
      "header",
      { class: "page-head" },
      el("div", { class: "skeleton skeleton-line", style: { width: "100px" } }),
      el("div", { class: "skeleton skeleton-title" }),
      el("div", { class: "skeleton skeleton-line skeleton-lede" })
    ),
    el("div", { class: "skeleton skeleton-line", style: { height: "64px", marginTop: "30px" } }),
    ...Array.from({ length: 8 }, () =>
      el("div", {
        class: "skeleton skeleton-line",
        style: { height: "42px", marginTop: "1px" },
      })
    )
  );
}

export function detailSkeleton() {
  return el(
    "div",
    { "aria-hidden": "true" },
    el("div", { class: "skeleton skeleton-line", style: { width: "120px", marginTop: "40px" } }),
    el("div", { class: "skeleton skeleton-title" }),
    el("div", { class: "skeleton skeleton-line", style: { width: "280px" } }),
    el(
      "div",
      { class: "detail-grid" },
      el("div", { class: "skeleton skeleton-block", style: { height: "380px" } }),
      el("div", { class: "skeleton skeleton-block", style: { height: "380px" } })
    )
  );
}

export function methodSkeleton() {
  return el(
    "div",
    { class: "method", "aria-hidden": "true" },
    el("div", { class: "skeleton skeleton-line", style: { width: "100px" } }),
    el("div", { class: "skeleton skeleton-title" }),
    ...Array.from({ length: 6 }, () =>
      el("div", { class: "skeleton skeleton-line", style: { height: "16px", width: "86%" } })
    )
  );
}
