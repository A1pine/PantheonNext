/**
 * Small, dependency-free chart primitives.
 *
 * Ranking bars are HTML so labels stay readable; time series use a normalized
 * SVG path with HTML labels, which keeps type legible at every viewport width.
 */

import { formatCompact } from "./format.mjs";
import { localizedDate, t } from "./i18n.mjs";
import { el, repoHref, svgEl } from "./ui.mjs";

export function renderRankBars(rows, { category, limit = 12 } = {}) {
  const scored = rows
    .filter((row) => typeof row.heat?.total === "number")
    .slice(0, limit);

  const list = el("ol", { class: "rank-list" });
  scored.forEach((row, index) => {
    const width = Math.max(0, Math.min(100, row.heat.total));
    const opacity = index === 0 ? 1 : index < 3 ? 0.82 : 0.58;
    list.append(
      el(
        "li",
        { class: "rank-item" },
        el(
          "a",
          {
            class: "rank-link",
            href: repoHref(row, category),
            title: t("#{rank} · {name} · {score} heat", {
              rank: row.heatRank ?? index + 1,
              name: row.name,
              score: row.heat.total.toFixed(1),
            }),
          },
          el("span", {
            class: "rank-number",
            text: String(row.heatRank ?? index + 1).padStart(2, "0"),
          }),
          el("span", { class: "rank-name", text: row.name }),
          el(
            "span",
            { class: "rank-track", "aria-hidden": "true" },
            el("span", {
              class: "rank-fill",
              style: {
                "--w": `${width}%`,
                "--o": String(opacity),
                "--delay": `${Math.min(index, 8) * 28}ms`,
              },
            })
          ),
          el("span", {
            class: "rank-value",
            text: row.heat.total.toFixed(1),
          })
        )
      )
    );
  });

  return list;
}

export function sparklineSVG(values, { title = "" } = {}) {
  const points = values.filter((value) => Number.isFinite(value));
  if (points.length < 2) return null;

  const width = 100;
  const height = 32;
  const padding = 4;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = (width - padding * 2) / (points.length - 1);

  const coordinates = points.map((value, index) => {
    const x = padding + index * step;
    const y =
      height -
      padding -
      ((value - min) / span) * (height - padding * 2);
    return [x, y];
  });
  const path = coordinates
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");

  const graphic = svgEl(
    "svg",
    {
      class: "sparkline",
      viewBox: `0 0 ${width} ${height}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
      focusable: "false",
    },
    svgEl("path", {
      d: path,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "vector-effect": "non-scaling-stroke",
    })
  );
  if (title) {
    graphic.prepend(svgEl("title", {}, title));
  }
  return graphic;
}

export function trendFigure(points, { label, valueFormatter = formatCompact } = {}) {
  const usable = points.filter(
    (point) =>
      typeof point?.date === "string" && Number.isFinite(point?.value)
  );
  if (usable.length < 2) return null;

  const values = usable.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const low = range === 0 ? min - 1 : min - range * 0.12;
  const high = range === 0 ? max + 1 : max + range * 0.12;

  const coordinates = usable.map((point, index) => {
    const x = (index / (usable.length - 1)) * 100;
    const y = 100 - ((point.value - low) / (high - low)) * 100;
    return [Math.max(0, Math.min(100, x)), Math.max(2, Math.min(98, y))];
  });

  const linePath = coordinates
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
  const areaPath = `${linePath} L100,100 L0,100 Z`;
  const last = coordinates[coordinates.length - 1];

  const uniqueLabels = [];
  for (const index of [0, Math.floor((usable.length - 1) / 2), usable.length - 1]) {
    const point = usable[index];
    if (!uniqueLabels.some((item) => item.date === point.date)) {
      uniqueLabels.push(point);
    }
  }

  const dataRows = usable.map((point) =>
    el(
      "tr",
      {},
      el("td", { text: localizedDate(point.date) }),
      el("td", { text: valueFormatter(point.value) })
    )
  );

  return el(
    "figure",
    {
      class: "trend",
      role: "group",
      "aria-label": label || t("Trend chart"),
    },
    el(
      "figcaption",
      { class: "trend-caption" },
      el("span", { text: label || t("Sampled days") }),
      el("span", {
        text: t("Peak {max} · Low {min}", {
          max: valueFormatter(max),
          min: valueFormatter(min),
        }),
      })
    ),
    el(
      "div",
      { class: "trend-plot" },
      svgEl(
        "svg",
        {
          viewBox: "0 0 100 100",
          preserveAspectRatio: "none",
          "aria-hidden": "true",
          focusable: "false",
        },
        svgEl("path", { class: "trend-area", d: areaPath }),
        svgEl("path", { class: "trend-line", d: linePath })
      ),
      el("span", {
        class: "trend-dot",
        "aria-hidden": "true",
        style: {
          left: `${last[0]}%`,
          top: `${last[1]}%`,
        },
      })
    ),
    el(
      "div",
      { class: "trend-x" },
      ...uniqueLabels.map((point) =>
        el("span", { text: localizedDate(point.date) })
      )
    ),
    el(
      "details",
      { class: "trend-data" },
      el("summary", { text: t("View sampled values") }),
      el(
        "table",
        {},
        el(
          "thead",
          {},
          el("tr", {}, el("th", { text: t("Snapshot") }), el("th", { text: label || t("Value") }))
        ),
        el("tbody", {}, ...dataRows)
      )
    )
  );
}

export function compositionBar(label, value, { max = 100, meta } = {}) {
  const ratio =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.min(1, value / max))
      : 0;
  return el(
    "li",
    { class: "composition-item" },
    el("span", { class: "composition-label", text: label }),
    el("span", {
      class: "composition-value",
      text: meta || (value === null || value === undefined ? "—" : value.toFixed(1)),
    }),
    el(
      "span",
      { class: "composition-track", "aria-hidden": "true" },
      el("span", { style: { "--w": `${ratio * 100}%` } })
    )
  );
}
