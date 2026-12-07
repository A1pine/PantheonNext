import { buildOverviewHash, parseHash } from "./router.mjs";
import {
  el,
  scrollToTop,
  setActiveNav,
  setDocumentTitle,
  setSnapshotChip,
} from "./ui.mjs";

const THEME_KEY = "pantheon-theme";
const main = document.getElementById("main");
const themeButton = document.querySelector('[data-role="theme"]');
const skipLink = document.querySelector('[data-role="skip"]');

skipLink?.addEventListener("click", (event) => {
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start" });
});

function activeTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function syncThemeButton() {
  if (!themeButton) return;
  const dark = activeTheme() === "dark";
  themeButton.setAttribute("aria-pressed", dark ? "true" : "false");
  themeButton.setAttribute(
    "aria-label",
    dark ? "Switch to light theme" : "Switch to dark theme"
  );
}

function applyTheme(theme, persist) {
  document.documentElement.dataset.theme = theme;
  syncThemeButton();
  if (!persist) return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be unavailable in private or embedded contexts.
  }
}

themeButton?.addEventListener("click", () => {
  applyTheme(activeTheme() === "dark" ? "light" : "dark", true);
});

try {
  const preference = window.matchMedia("(prefers-color-scheme: dark)");
  preference.addEventListener("change", (event) => {
    try {
      if (localStorage.getItem(THEME_KEY)) return;
    } catch {
      // Fall through and follow the system preference.
    }
    applyTheme(event.matches ? "dark" : "light", false);
  });
} catch {
  // matchMedia is optional; the inline boot script already picked a theme.
}

function placeholder(route) {
  return el(
    "section",
    { class: "page-head" },
    el("p", { class: "eyebrow", text: "Pantheon · Under construction" }),
    el("h1", { class: "page-title" }, "The observatory is being assembled."),
    el("p", {
      class: "page-lede",
      text: `The rebuilt ${route.view} view is loading its data layer.`,
    })
  );
}

function routeTitle(route) {
  const category = route.category === "general" ? "General" : "Science";
  if (route.view === "method") return "Method";
  if (route.view === "repo") return `${route.owner}/${route.name}`;
  if (route.view === "rankings") return `Rankings · ${category}`;
  return `Overview · ${category}`;
}

function render() {
  const route = parseHash(window.location.hash);
  const category = route.category || "science";
  setActiveNav(route.view, category);
  setSnapshotChip(null);
  setDocumentTitle(routeTitle(route));
  scrollToTop();
  main.replaceChildren(placeholder(route));
}

if (!window.location.hash) {
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}${buildOverviewHash(
      "science"
    )}`
  );
}

window.addEventListener("hashchange", render);
syncThemeButton();
render();
