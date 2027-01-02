"use strict";

const $ = id => document.getElementById(id);
const iconSprite = new URL(
  "icons.svg",
  document.currentScript?.src || document.querySelector('script[src$="shared.js"]')?.src || location.href
).pathname;
const iconSvg = id => `<svg class="icon" aria-hidden="true"><use href="${iconSprite}#${id}"/></svg>`;
// Buttery: the movement kit loads once for every page. start() also picks up controls added later.
const motionReady = import(new URL("buttery.js", document.currentScript?.src || location.href).href)
  .then(bt => {
    window.BT = bt;
    bt.start();
    return bt;
  })
  .catch(error => {
    console.warn("Motion kit unavailable", error);
    return null;
  });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
});
const date = iso => {
  if (typeof iso !== "string" || !iso.trim()) return "Not stated";
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "Not stated" : dateFormat.format(parsed);
};
const price = n => typeof n === "number" && Number.isFinite(n)
  ? "$" + n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })
  : "Not stated";
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

// chartColorHex from the provider research. Keep display choices out of the CSV.
const brands = new Map([
  ["100millionseek", ["100millionseek", "#10B981"]],
  ["RouterPlus", ["routerplus", "#2449B8"]],
  ["Token Harbor", ["tokenharbor", "#6B8A00"]],
  ["OpenKodo", ["openkodo", "#FF6A3D"]],
  ["OpenCode", ["opencode", "#626262"]],
  ["Vercel", ["vercel", "#000000"]],
  ["Command Code", ["commandcode", "#2E1B9C"]],
  ["Synthetic", ["synthetic", "#4338CA"]],
  ["DeepRelay", ["deeprelay", "#2E94C6"]],
  ["Experiential", ["experiential", "#168A49"]],
  ["Fireworks Nexus", ["fireworksnexus", "#7A155C"]],
  ["Ollama", ["ollama", "#8A8A8A"]],
  ["Ozore", ["ozore", "#6366F1"]],
  ["NanoGPT", ["nanogpt", "#015A9E"]],
  ["OpenDesign", ["opendesign", "#218C00"]],
  ["Mistral Vibe", ["mistralvibe", "#C4001D"]],
  ["UnoRouter", ["unorouter", "#9333EA"]],
  ["Openscale", ["openscale", "#C026D3"]],
  ["xKiro", ["xkiro", "#0E7490"]],
  ["OMP Pass", ["omppass", "#9A3412"]],
  ["BujuanTools", ["bujuantools", "#2A2724"]],
  ["OakLM", ["oaklm", "#3D9C63"]]
]);

// Key by provider name. Values contain operator (city, country), ISO alpha-2 code
// and optional hosting regions. Omit unverified fields.
const providerLocations = new Map([
    ['100millionseek', { code: "CA", operator: "Canada (OVHcloud server hosting; upstream model provider not named)" }],
    ['RouterPlus', { operator: "US (EVO HQ Inc, Delaware; 1214 host unpublished)" }],
    ['Vercel', { code: "US", operator: "US (Vercel Inc., Covina CA; 1214 via Wafer US endpoint; Token Pass also advertises US/EU)" }],
    ['Mistral Vibe', { operator: "France (Mistral AI SAS, Paris; DeepSeek 1017 / 1214 host unpublished; EU data default, optional EU/US regional API endpoints)" }],
    ['DeepRelay', { operator: "US / Malaysia / China (varies by model; 1214 host unpublished)" }],
    ['OpenDesign', { operator: "US / China (operator Powerformer, Inc. / Shanghai signing entity; 1214 host unpublished)" }],
    ['Experiential', { code: "US", operator: "US (Resolute Labs AI, Inc., San Francisco, CA; US site/services servers; 1214 host unpublished)" }],
    ['Token Harbor', { operator: "Singapore (TH TECHNOLOGY PTE. LTD., UEN 202630148W; 1214 host unpublished)" }],
    ['OpenKodo', { operator: "Singapore (operator; 1214 host unpublished)" }],
    ['OpenCode', { operator: "US / EU / China (Global opt-in)" }],
    ['Command Code', { operator: "US (Langbase, Inc., San Francisco CA; open-source models US / EU / Singapore; 1214 host unpublished)" }],
    ['Fireworks Nexus', { code: "US", operator: "US (only Nexus region)" }],
    ['Ozore', { operator: "US (JoeTec Networks Inc., Lexington, KY; 1214 host unpublished)" }],
    ['Ollama', { operator: "US (Ollama Inc.; cloud US primarily / Europe for capacity; 1214 host unpublished)" }],
    ['Synthetic', { code: "US", operator: "US (1214 inference: US datacenters; other models: own GPUs in US / Finland)" }],
    ['NanoGPT', { operator: "US (NanoGPT LLC, Delaware; 1214 routed to multi-region upstream providers — US, EU, global, CN, SG, ID and undisclosed regions)" }],
    ['UnoRouter', { operator: "China / US (DeepSeek 1214 provider groups: CN native, US or- route; operator Andrius Ziobakas sole proprietorship, Sankt Augustin, Germany)" }],
    ['Openscale', { operator: "AFG Ventura Teknologi Pte Ltd (operator; 1214 host unpublished)" }],
    ['xKiro', { operator: "Vietnam (XKIRO Household Business, Bac Ninh; 1214 host unpublished)" }],
    ['OMP Pass', { operator: "US (fal – Features & Labels, Inc., San Francisco; 1214 host unpublished)" }],
    ['BujuanTools', { operator: "1214 host unpublished" }],
    ['OakLM', { operator: "1214 host unpublished (upstream inference providers unnamed; operator location unpublished)" }]
  ]);

function hostLocation(provider) {
  const location = providerLocations.get(provider);
  if (!location?.operator && !location?.hosting) return null;
  const content = element("div", "host-location");
  if (location.operator) {
    if (/^[A-Z]{2}$/.test(location.code)) {
      const flag = element("span", "", String.fromCodePoint(...[...location.code].map(c => 0x1f1e6 + c.charCodeAt(0) - 65)));
      flag.setAttribute("aria-hidden", "true");
      content.append(flag, " ");
    }
    content.append(location.operator);
  }
  if (location.hosting) content.append(element("div", "hosting", "Hosting: " + location.hosting));
  return content;
}

function tokens(n) {
  const [divisor, suffix] = n >= 1e9 ? [1e9, "B"] : n >= 1e6 ? [1e6, "M"] : n >= 1e3 ? [1e3, "K"] : [1, ""];
  return Number((n / divisor).toFixed(suffix === "B" ? 3 : 2)) + suffix;
}

let plans = [];
let multiplier = 1;
// ∞* means no published token cap. This footnote text is shown visibly (never
// hover-only) and is the aria-describedby target for ∞* values. Wording is
// attributed, not asserted: rate limits/agent slots apply and one user report
// describes slowdowns; actual tokens per $5 are unknown.
const infinityNoteText = "*No published token cap. API rate limits and paid agent slots apply (extra slots may queue). One Lite user reported much slower responses during heavy use — see User report. Actual tokens per $5 are unknown.";
const tokenEstimate = n => n === 0 ? "N/A" : n < 0 ? "∞*" : tokens(n * multiplier);

const defaultMix = [97, 2, 1];
// USD per million cached, fresh and output tokens. See research/cache-97-recalculation.md.
// A uniform multiplier cancels in the ratio. This covers peak (2×), flat peak
// (including RouterPlus and the assumed Vibe Pro pool), and Token Harbor's promo.
const listRates = [0.003, 0.15, 0.60];
const mixRates = new Map([
  ...["Command Code", "Experiential", "Fireworks Nexus", "Mistral Vibe", "Ollama",
    "OMP Pass", "OpenCode", "OpenDesign", "OpenKodo", "RouterPlus", "Token Harbor",
    "Vercel", "xKiro"].map(provider => [provider, listRates]),
  ["BujuanTools", [0.003, 0.14, 0.56]], // research/bujuantools.json
  ["Synthetic", [0.003, 0.06, 0.30]],
  // UnoRouter shown at worst case only, priced at today's best cache hit
  // seller for both cases (see below).
  ["UnoRouter", [0.0022, 0.03, 0.11]],
  ["OakLM", [0.0015, 0.018, 0.09]]
]);

// UnoRouter pricing: today's best cache hit seller tk1-s119-2213 (Jan 1),
// USD per million cached/fresh/output, with its 48.07% cache hit. Baseline
// is its measured mix: 99% input at 48.07% cached, 1% output.
const unoRouterRates = [0.0022, 0.03, 0.11];
const unoRouterBaseline = [47.5893, 51.4107, 1];
const unoRouterCacheHit = 0.4807;

function estimatesAtMix(plan, mix) {
  const rates = mixRates.get(plan.provider);
  // Keep token caps, Ozore's disputed estimate, N/A and unlimited as published.
  if (!rates || plan.tokensPer5Best <= 0) {
    return { tokensPer5Worst: plan.tokensPer5Worst, tokensPer5Best: plan.tokensPer5Best };
  }
  const blend = (r, shares) => r.reduce((sum, rate, i) => sum + rate * shares[i], 0);
  const factor = blend(rates, defaultMix) / blend(rates, mix);
  if (plan.provider === "UnoRouter") {
    // Cap cached input at today's seller's cache hit; excess counts as fresh.
    // Both cases use this factor, so worst and best stay equal at any mix.
    const cached = Math.min(mix[0], unoRouterCacheHit * (mix[0] + mix[1]));
    const todayShares = [cached, mix[0] + mix[1] - cached, mix[2]];
    const todayFactor = blend(unoRouterRates, unoRouterBaseline) / blend(unoRouterRates, todayShares);
    return {
      tokensPer5Worst: plan.tokensPer5Worst * todayFactor,
      tokensPer5Best: plan.tokensPer5Best * todayFactor
    };
  }
  return {
    tokensPer5Worst: plan.tokensPer5Worst * factor,
    tokensPer5Best: plan.tokensPer5Best * factor
  };
}

function validMix(mix) {
  return Array.isArray(mix) && mix.length === 3
    && mix.every(n => Number.isInteger(n) && n >= 0 && n <= 100)
    && mix[0] + mix[1] + mix[2] === 100;
}

function readStoredMix(fallback = defaultMix) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("tokens-mix"));
    if (validMix(saved)) return saved;
  } catch {
    // Missing or restricted session storage.
  }
  return fallback;
}

function updateMethodEstimates() {
  for (const field of document.querySelectorAll("[data-estimate]")) {
    const plan = plans.find(p => p.name === field.dataset.estimate);
    if (plan) field.textContent = tokenEstimate(plan.tokensPer5Worst);
  }
}

function applyUnit(amount, { animate = false } = {}) {
  const unit = amount === 10 ? 10 : 5;
  multiplier = unit / 5;
  const title = "Tokens per " + price(unit);
  if (/Tokens per \$\d+/.test(document.title)) {
    document.title = document.title.replace(/Tokens per \$\d+/, title);
  } else {
    document.title = title + " · DeepSeek V4.1 Flash 1214 plans";
  }
  const brandTitle = $("brand-title");
  if (brandTitle) brandTitle.textContent = title;
  const chartHeading = $("chart-heading");
  if (chartHeading) chartHeading.textContent = title;
  for (const label of document.querySelectorAll(".unit-price")) label.textContent = price(unit);
  updateMethodEstimates();
  for (const field of document.querySelectorAll("[data-per5]")) {
    field.textContent = tokenEstimate(Number(field.dataset.per5));
  }
  const notesUnit = $("notes-unit");
  if (notesUnit && typeof window.__unitRedraw !== "function") notesUnit.hidden = multiplier === 1;
  window.__unitAnimate = animate;
  if (typeof window.__unitRedraw === "function") window.__unitRedraw(animate);
  window.__unitAnimate = false;
}

function readStoredUnit() {
  try {
    const saved = sessionStorage.getItem("tokens-unit");
    return saved === "10" ? 10 : 5;
  } catch {
    return 5;
  }
}

function writeStoredUnit(amount) {
  try {
    sessionStorage.setItem("tokens-unit", String(amount));
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

function syncUnitInputs(amount) {
  for (const input of document.querySelectorAll('input[name="unit"]')) {
    input.checked = Number(input.value) === amount;
  }
}

function bindUnitControls(redraw) {
  if (typeof redraw === "function") window.__unitRedraw = redraw;
  for (const input of document.querySelectorAll('input[name="unit"]')) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      const amount = Number(input.value) === 10 ? 10 : 5;
      const change = () => {
        writeStoredUnit(amount);
        applyUnit(amount, { animate: true });
      };
      const glideTargets = [...document.querySelectorAll("[data-unit-glide]")];
      if (window.BT && glideTargets.length) window.BT.glide(glideTargets, change);
      else change();
    });
  }
  const initial = readStoredUnit();
  syncUnitInputs(initial);
  applyUnit(initial);
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    const stored = readStoredUnit();
    syncUnitInputs(stored);
    applyUnit(stored);
  });
}

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

// Speed as three labelled lines (official vs live vs user-reported); null when none exists.
function speedLines(plan) {
  const official = (plan.tpsOfficial || "").trim();
  const live = (plan.tpsLive || "").trim();
  const reported = (plan.tpsReported || "").trim();
  if (!official && !live && !reported) return null;
  const box = element("div", "speed-lines");
  for (const [label, value] of [["Official", official], ["Live", live], ["Reported", reported]]) {
    if (!value) continue;
    const line = element("div", "speed-line");
    line.append(element("span", "speed-label", label), element("span", "speed-value", value));
    box.append(line);
  }
  return box;
}

// Catch highlights as a point list: first point is the catch, rest are key limits.
function catchPoints(plan) {
  const points = (plan.notes || "").split(/\s*;\s*/).map(s => s.trim()).filter(Boolean);
  if (!points.length) return null;
  const list = element("ul", "catch-points");
  points.forEach((point, i) => {
    const item = element("li", i === 0 ? "catch-first" : "");
    if (i === 0) item.append(element("span", "catch-label", "Catch"));
    item.append(document.createTextNode(point));
    list.append(item);
  });
  return list;
}

function sourceLink(plan, asButton = false) {
  if (!/^https?:\/\//i.test(plan.source)) return element("span", "", plan.source || "Not listed");
  const link = element("a", "source-link", "Official plan");
  if (asButton) link.classList.add("control");
  link.href = plan.source;
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-label", "Official plan for " + plan.name + " (opens in a new tab)");
  link.innerHTML += " " + iconSvg("external");
  return link;
}

// Structured user reports, rendered inside the collapsible facts below them.
// All report text goes through textContent; the link is https-only.
function userReportsBlock(plan) {
  if (!Array.isArray(plan.userReports)) return null;
  const reports = plan.userReports.filter(report => report && typeof report === "object");
  if (!reports.length) return null;
  const box = element("div", "user-reports");
  box.append(element("h3", "user-report-heading", "User report"));
  for (const report of reports) {
    const item = element("div", "user-report");
    const meta = [report.source, report.date].filter(v => typeof v === "string" && v.trim()).join(" · ");
    if (meta) item.append(element("p", "user-report-meta", meta));
    if (typeof report.summary === "string" && report.summary.trim()) {
      item.append(element("p", "", report.summary));
    }
    let reportUrl = null;
    try {
      const parsed = new URL(typeof report.url === "string" ? report.url.trim() : "");
      if (parsed.protocol === "https:") reportUrl = parsed.href;
    } catch {
      // Malformed or non-https report URLs render no link.
    }
    if (reportUrl) {
      const link = element("a", "user-report-link", "Read report");
      link.href = reportUrl;
      link.target = "_blank";
      link.rel = "noopener";
      item.append(link);
    }
    box.append(item);
  }
  return box;
}

// Keep context limits in the original catch points, with the provider's wording.
// Order: short Catch (always visible where the facts collapse) -> collapsible
// official facts -> user report inside that collapsible, below the facts.
function planDetails(plan, { showSource = true } = {}) {
  const box = element("div", "plan-details");
  if (showSource) {
    const source = element("div", "detail-source");
    const checked = typeof plan.lastChecked === "string" && !Number.isNaN(Date.parse(plan.lastChecked))
      ? "Last checked " + date(plan.lastChecked) : "Last checked not stated";
    source.append(element("span", "", checked), sourceLink(plan, true));
    box.append(source);
  }
  const points = catchPoints(plan);
  if (points) box.append(points);
  const facts = element("div", "official-facts");
  const list = element("dl", "plan-facts");
  function add(label, value, className = "") {
    const group = element("div", className);
    const content = element("dd");
    content.append(value);
    group.append(element("dt", "", label), content);
    list.append(group);
  }
  add("Usage limits", typeof plan.weeklyCap === "string" && plan.weeklyCap.trim() ? plan.weeklyCap : "Not stated", "detail-cap");
  const rate = typeof plan.rateLimit === "string" ? plan.rateLimit.trim() : "";
  const concurrent = typeof plan.concurrentLimit === "string" ? plan.concurrentLimit.trim() : "";
  if (rate || concurrent) {
    const lines = element("div", "rate-concurrent-lines");
    if (rate) lines.append(element("div", "rate-line", rate));
    if (concurrent) {
      for (const line of concurrent.split("\n").map(s => s.trim()).filter(Boolean)) {
        lines.append(element("div", "rate-line", line));
      }
    }
    add("Rate & concurrency", lines, "detail-rate-concurrent");
  }
  const speed = speedLines(plan);
  if (speed) add("Speed (tokens/s)", speed, "detail-speed");
  add("Monthly price", plan.pricePerMonth === undefined || plan.pricePerMonth === null ? "Not stated" : price(plan.pricePerMonth));
  add("Yearly discount", typeof plan.yearlyDiscount === "string" && plan.yearlyDiscount ? plan.yearlyDiscount : "None");
  const location = hostLocation(plan.provider);
  if (location) add("Host location", location, "detail-location");
  facts.append(list);
  const reports = userReportsBlock(plan);
  if (reports) facts.append(reports);
  box.append(facts);
  return box;
}

// Escape works from a disclosure button and from links inside its panel.
function bindEscape(button, panel) {
  function close(event) {
    if (event.key !== "Escape" || button.getAttribute("aria-expanded") !== "true") return;
    event.stopPropagation();
    button.click();
    button.focus();
  }
  button.addEventListener("keydown", close);
  panel.addEventListener("keydown", close);
}

function planLabel(plan, base = "") {
  const label = element("span", "plan-label");
  const [slug, color] = brands.get(plan.provider) || [];
  const mark = element("span", "mark");
  mark.setAttribute("aria-hidden", "true");
  function fallback() {
    mark.classList.add("initials");
    if (color) mark.style.setProperty("--provider", color);
    mark.textContent = plan.provider.split(/\s+/).map(word => word[0]).join("").slice(0, 2);
  }
  if (slug) {
    const logo = element("img");
    logo.alt = "";
    logo.addEventListener("error", fallback, { once: true });
    logo.src = base + "logos/" + slug + ".png";
    mark.append(logo);
  } else {
    fallback();
  }
  label.append(mark, element("span", "plan-name", plan.name));
  return label;
}

function planFragment(plan) {
  let tier = plan.name;
  if (tier.toLowerCase().startsWith(plan.provider.toLowerCase())) {
    tier = tier.slice(plan.provider.length).trim();
  }
  if (!tier) tier = plan.name;
  return tier
    .toLowerCase()
    .replace(/\$(?=\d)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function setFoldOpen(details, open, animate = true) {
  if (!details) return;
  if (typeof details._setFold === "function") {
    details._setFold(open, animate);
    return;
  }
  details.open = open;
}

function setupFold(details) {
  const body = details.querySelector(":scope > .fold-body");
  if (!body) return;
  const summary = details.querySelector(":scope > summary");
  let running = null;
  const pace = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bt-pace")) || 1;
  const ease = () => getComputedStyle(document.documentElement).getPropertyValue("--bt-ease").trim() || "cubic-bezier(.2, .7, .2, 1)";
  const apply = (open, animate = true) => {
    const current = details.open ? body.getBoundingClientRect().height : 0;
    running?.cancel();
    running = null;
    const can = animate && window.BT && !matchMedia("(prefers-reduced-motion: reduce)").matches && pace() > .01;
    const frame = height => ({ height: height + "px", overflow: "clip", boxSizing: "border-box" });
    if (open) {
      details.open = true;
      details.classList.add("fold-open");
      body.classList.add("is-open");
      if (!can) {
        body.style.visibility = body.style.overflow = body.style.boxSizing = "";
        return;
      }
      body.style.visibility = "visible";
      const full = body.getBoundingClientRect().height;
      const footer = document.querySelector("footer");
      const top = details.getBoundingClientRect().top;
      const summaryHeight = summary?.getBoundingClientRect().height || 0;
      const cap = innerHeight - top - summaryHeight + (footer?.getBoundingClientRect().height || 0) + 48;
      const target = Math.min(full, Math.max(120, cap));
      const move = body.animate([frame(current), frame(target)], { duration: 280 * pace(), easing: ease() });
      running = move;
      move.onfinish = () => {
        if (running !== move) return;
        running = null;
        body.style.visibility = body.style.overflow = body.style.boxSizing = "";
      };
    } else {
      details.classList.remove("fold-open");
      if (!details.open) {
        body.classList.remove("is-open");
        return;
      }
      body.style.visibility = "visible";
      body.classList.remove("is-open");
      if (!can) {
        body.style.visibility = body.style.overflow = body.style.boxSizing = "";
        details.open = false;
        return;
      }
      const move = body.animate([frame(current), frame(0)], { duration: 280 * pace(), easing: ease() });
      running = move;
      move.onfinish = () => {
        if (running !== move) return;
        running = null;
        body.style.visibility = body.style.overflow = body.style.boxSizing = "";
        if (!details.classList.contains("fold-open")) details.open = false;
      };
    }
  };
  details._setFold = apply;
  details.addEventListener("click", event => {
    const target = event.target.closest("summary");
    if (!target || target.parentElement !== details) return;
    event.preventDefault();
    apply(!details.classList.contains("fold-open"), true);
  });
  if (details.open) {
    details.classList.add("fold-open");
    body.classList.add("is-open");
  }
}

document.querySelectorAll("details.fold").forEach(setupFold);

// All provider shells and the home page use the same navigation and export.
function setupNavigation() {
  const download = $("download");
  if (download) {
    download.classList.remove("control");
    document.querySelector("footer").prepend(download);
  }
  const links = document.querySelector(".jumps");
  links.id = "nav-links";
  const toggle = element("button", "menu-toggle", "Menu");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", links.id);
  toggle.innerHTML += iconSvg("chevron");
  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  });
  const closeMenu = () => {
    toggle.setAttribute("aria-expanded", "false");
    window.BT?.shine(links);
  };
  links.addEventListener("click", closeMenu);
  function closeOutside(event) {
    if (!toggle.contains(event.target) && !links.contains(event.target)) closeMenu();
  }
  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
  window.matchMedia("(max-width: 800px)").addEventListener("change", closeMenu);
  bindEscape(toggle, links);
  links.before(toggle);
}

setupNavigation();

// Stable CSV columns. userReports is excluded (structured narrative, rendered
// in plan details only); missing values export as empty, never "undefined".
const csvColumns = [
  "name", "provider", "pricePerMonth", "tokensPer5Worst", "tokensPer5Best",
  "weeklyCap", "rateLimit", "concurrentLimit",
  "tpsOfficial", "tpsLive", "tpsReported", "models",
  "yearlyDiscount", "source", "lastChecked", "notes"
];

function csvCell(plan, key) {
  const value = plan?.[key];
  if (value === undefined || value === null) return "";
  if (key.startsWith("tokensPer5") && value < 0) return "Unlimited";
  if (Array.isArray(value)) return value.filter(v => ["string", "number", "boolean"].includes(typeof v)).join(",");
  if (typeof value === "object") return "";
  return value;
}

function downloadCSV(source = plans) {
  if (!source.length) return;
  const keys = csvColumns;
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  const lines = [keys, ...source.map(plan => keys.map(key => csvCell(plan, key)))];
  const file = new Blob([lines.map(line => line.map(quote).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "tokens-per-5.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
