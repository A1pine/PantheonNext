import { createDataClient, isAbortError } from "./data.mjs";
import { buildOverviewHash, parseHash } from "./router.mjs";
import {
  el,
  errorBlock,
  scrollToTop,
  setActiveNav,
  setDocumentTitle,
  setSnapshotChip,
} from "./ui.mjs";
import * as overviewView from "./views/overview.mjs";
import * as rankingsView from "./views/rankings.mjs";
import * as detailView from "./views/detail.mjs";
import * as methodView from "./views/method.mjs";
import { todayKey } from "./format.mjs";
import {
  categoryLabel,
  getLanguage,
  setLanguage,
  t,
} from "./i18n.mjs";
import {
  VOTE_CHANGE_EVENT,
  VOTE_STORAGE_KEY,
  voteStore,
} from "./vote.mjs";

const THEME_KEY = "pantheon-theme";
const main = document.getElementById("main");
const themeButton = document.querySelector('[data-role="theme"]');
const langButton = document.querySelector('[data-role="lang"]');
const skipLink = document.querySelector('[data-role="skip"]');
const client = createDataClient();

let renderToken = 0;
let routeController = null;
let lastRouteKey = null;
let lastLocalDate = todayKey();

function scheduleVoteRollover() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  const delay = Math.max(1000, next.getTime() - now.getTime());
  window.setTimeout(() => {
    const changed = todayKey() !== lastLocalDate;
    document.dispatchEvent(new CustomEvent(VOTE_CHANGE_EVENT));
    if (changed) {
      // render() detects the local date rollover, refreshes the cache and
      // updates snapshot-age labels even when the user never voted.
      render();
    }
    scheduleVoteRollover();
  }, delay);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (todayKey() === lastLocalDate) return;
  document.dispatchEvent(new CustomEvent(VOTE_CHANGE_EVENT));
  render();
});

window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== VOTE_STORAGE_KEY) return;
  document.dispatchEvent(new CustomEvent(VOTE_CHANGE_EVENT));
});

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
    t(dark ? "Switch to light theme" : "Switch to dark theme")
  );
}

function applyShellTranslations() {
  document.documentElement.lang = getLanguage() === "zh" ? "zh-CN" : "en";
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll("[data-i18n-aria]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  }
  const description = document.querySelector('meta[name="description"]');
  if (description) {
    description.setAttribute(
      "content",
      t("PantheonNext tracks the heat and momentum of open-source auto-research projects.")
    );
  }
  syncThemeButton();
}

function syncLanguageButton() {
  if (!langButton) return;
  const chinese = getLanguage() === "zh";
  langButton.textContent = chinese ? "EN" : "中";
  langButton.setAttribute(
    "aria-label",
    t(chinese ? "Switch to English" : "Switch to Chinese")
  );
}

langButton?.addEventListener("click", () => {
  setLanguage(getLanguage() === "zh" ? "en" : "zh");
  applyShellTranslations();
  syncLanguageButton();
  render();
});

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

function routeTitle(route) {
  if (route.view === "method") return t("Method");
  if (route.view === "repo") return `${route.owner}/${route.name}`;
  if (route.view === "rankings") {
    return t("Rankings · {category}", {
      category: categoryLabel(route.category),
    });
  }
  return t("Overview · {category}", {
    category: categoryLabel(route.category),
  });
}

function placeholder(route) {
  return el(
    "section",
    { class: "page-head" },
    el("p", { class: "eyebrow", text: "PantheonNext" }),
    el("h1", { class: "page-title" }, t("This view is being assembled.")),
    el("p", {
      class: "page-lede",
      text: t(
        "The {view} view is not wired yet. The editorial shell and the data layer are in place.",
        { view: route.view }
      ),
    })
  );
}

function showError(error) {
  const missing = error?.code === "missing";
  main.replaceChildren(
    errorBlock({
      title: t(
        missing ? "No snapshot is available" : "The snapshot could not be loaded"
      ),
      body: t(
        missing
          ? "Serve the project over HTTP and check that status/ contains a recent snapshot."
          : "Check that the site is served over HTTP and that the snapshot and score files are present."
      ),
      onRetry: () => {
        client.refresh();
        render();
      },
    })
  );
}

async function render() {
  const route = parseHash(window.location.hash);
  const category = route.category || "science";
  const currentDate = todayKey();
  if (currentDate !== lastLocalDate) {
    lastLocalDate = currentDate;
    client.refresh();
  }
  const routeKey = `${route.view}|${category}|${route.owner || ""}|${
    route.name || ""
  }`;
  const scroll = lastRouteKey !== null && routeKey !== lastRouteKey;
  lastRouteKey = routeKey;

  setActiveNav(route.view, category);
  setSnapshotChip(null);
  setDocumentTitle(routeTitle(route));
  if (scroll) scrollToTop();

  routeController?.abort();
  routeController = new AbortController();
  const token = ++renderToken;

  const views = {
    overview: overviewView,
    rankings: rankingsView,
    repo: detailView,
    method: methodView,
  };
  const view = views[route.view];
  if (!view) {
    main.replaceChildren(placeholder(route));
    return;
  }

  main.setAttribute("aria-busy", "true");
  main.replaceChildren(view.skeleton(route));

  try {
    await view.render(main, {
      category,
      state: route.state,
      owner: route.owner,
      name: route.name,
      client,
      signal: routeController.signal,
    });
  } catch (error) {
    if (isAbortError(error) || token !== renderToken) return;
    showError(error);
  } finally {
    if (token === renderToken) main.removeAttribute("aria-busy");
  }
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
setLanguage(getLanguage());
applyShellTranslations();
syncLanguageButton();
scheduleVoteRollover();
render();
