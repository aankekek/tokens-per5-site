"use strict";

const chartOpen = new Set();
const expandedPlans = new Set();
const tableSort = { key: "tokensPer5Worst", descending: true };
let openProvider = null;
let plansOpen = false;
let originalPlans = [];
let tokenMix = defaultMix;
let dragActive = false;
let customMixActive = false;
let barsFlowStop = null;
let tableMotionEnabled = false;
let chartValuesReady = false;

function setBarsFlow(on) {
  if (on && !barsFlowStop && window.BT) barsFlowStop = window.BT.flow($("bars"));
  else if (!on && barsFlowStop) {
    barsFlowStop();
    barsFlowStop = null;
  }
}

function setTableFlow(on) {
  tableMotionEnabled = Boolean(on);
}

function setFlows(on) {
  setBarsFlow(on);
  setTableFlow(on);
}

function syncCustomMix(animate = true) {
  const el = $("custom-mix");
  if (!el) return;
  const mixOpen = $("mix-toggle")?.getAttribute("aria-expanded") === "true";
  const visible = customMixActive && !mixOpen;
  if (animate && window.BT) window.BT.show(el, visible);
  else el.hidden = !visible;
}

// Flatten structured user reports for search; absent reports contribute "".
function userReportText(plan) {
  if (!Array.isArray(plan?.userReports)) return "";
  return plan.userReports
    .map(report => report && typeof report === "object"
      ? [report.source, report.date, report.url, report.summary].filter(v => typeof v === "string").join(" ")
      : "")
    .join(" ");
}

const isProvisional = plan => plan.provider === "OpenDesign" && /provisional/i.test(plan.notes || "");

// Providers claiming zero data retention by default, including upstream.
const zdrProviders = new Set([
  "RouterPlus", "Vercel", "DeepRelay", "OpenDesign", "OpenCode",
  "Fireworks Nexus", "OpenKodo", "Ollama", "Synthetic"
]);
const chartFilters = {
  zdr: plan => zdrProviders.has(plan.provider),
  // UnoRouter's equal cases are worst-only by design, not a flat 24/7 rate.
  flat: plan => plan.tokensPer5Best !== 0 && plan.tokensPer5Worst === plan.tokensPer5Best && plan.provider !== "UnoRouter",
  under10: plan => plan.pricePerMonth > 0 && plan.pricePerMonth <= 10,
  available: plan => plan.tokensPer5Best !== 0 && !isProvisional(plan)
    && plan.name !== "RouterPlus Pass" && plan.name !== "RouterPlus Pass Plus"
    && !/waitlist|signups paused/i.test(plan.notes || "")
};
const activeFilters = new Set();
const filterChips = document.querySelectorAll("#chart-filters .filter-chip");

function providerSlug(provider) {
  return (brands.get(provider) || [])[0] || "";
}

function providerColor(provider) {
  return (brands.get(provider) || [])[1] || "";
}

function providerMark(provider) {
  const slug = providerSlug(provider);
  const color = providerColor(provider);
  const mark = element("span", "mark");
  mark.setAttribute("aria-hidden", "true");
  function fallback() {
    mark.classList.add("initials");
    if (color) mark.style.setProperty("--provider", color);
    mark.textContent = provider.split(/\s+/).map(word => word[0]).join("").slice(0, 2);
  }
  if (slug) {
    const logo = element("img");
    logo.alt = "";
    logo.addEventListener("error", fallback, { once: true });
    logo.src = "logos/" + slug + ".png";
    mark.append(logo);
  } else {
    fallback();
  }
  return mark;
}

function sortValue(plan, key) {
  const value = plan[key];
  if (key.startsWith("tokens") && value === 0) return "";
  if (key.startsWith("tokens") && value < 0) return Infinity;
  if (key === "weeklyCap") {
    const match = (value || "").match(/^([\d.]+)\s*([KMB])?\s*tokens$/i);
    if (match) return Number(match[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[match[2]?.toUpperCase()] || 1);
  }
  if (key === "tps") {
    const match = (plan.tpsOfficial || plan.tpsLive || plan.tpsReported || "").replaceAll(",", "").match(/[\d.]+/);
    return match ? Number(match[0]) : "";
  }
  if (key === "yearlyDiscount" && value === "None") return "0%";
  return value;
}

function sorted(items, key, descending) {
  return [...items].sort((a, b) => {
    const x = sortValue(a, key), y = sortValue(b, key);
    if (x === "" || y === "") {
      return Number(x === "") - Number(y === "") || collator.compare(a.name, b.name);
    }
    if (typeof x !== typeof y) return typeof x === "number" ? -1 : 1;
    const order = typeof x === "number" ? x - y : collator.compare(x, y);
    return (descending ? -order : order) || collator.compare(a.name, b.name);
  });
}

function providerTiers(provider) {
  return plans
    .filter(p => p.provider === provider)
    .sort((a, b) => (a.pricePerMonth - b.pricePerMonth) || collator.compare(a.name, b.name));
}

function gridColumnCount(grid) {
  const cols = getComputedStyle(grid).gridTemplateColumns;
  if (!cols || cols === "none") return 1;
  return cols.trim().split(/\s+/).length;
}

const motionPace = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bt-pace")) || 1;

function disposePanel(panel) {
  if (panel._removeTimer) {
    clearTimeout(panel._removeTimer);
    panel._removeTimer = null;
  }
  panel.remove();
}

function closeProviderGroup(returnFocus = false, animate = true) {
  const grid = $("provider-grid");
  const panels = [...grid.querySelectorAll(".dir-tiers")];
  const prevTrigger = openProvider ? grid.querySelector(`.dir-toggle[data-provider="${CSS.escape(openProvider)}"]`) : null;
  const focusInside = panels.some(panel => panel.contains(document.activeElement));
  for (const panel of panels) {
    if (panel.dataset.closing !== undefined) continue;
    panel.dataset.closing = "";
    panel.inert = true;
    if (animate && window.BT) {
      window.BT.show(panel, false);
      panel._removeTimer = setTimeout(() => {
        panel._removeTimer = null;
        panel.remove();
      }, 600 * motionPace());
    } else {
      disposePanel(panel);
    }
  }
  for (const item of grid.querySelectorAll(".dir-item.is-open")) item.classList.remove("is-open");
  for (const btn of grid.querySelectorAll(".dir-toggle[aria-expanded='true']")) btn.setAttribute("aria-expanded", "false");
  openProvider = null;
  if ((returnFocus || focusInside) && prevTrigger) prevTrigger.focus();
}

function openProviderGroup(provider, animate = true) {
  const grid = $("provider-grid");
  if (openProvider === provider) {
    closeProviderGroup(true, animate);
    return;
  }
  closeProviderGroup(false, animate);
  const items = [...grid.querySelectorAll(".dir-item")];
  const index = items.findIndex(el => el.dataset.provider === provider);
  if (index === -1) return;
  const item = items[index];
  const trigger = item.querySelector(".dir-toggle");
  if (!trigger) return;

  openProvider = provider;
  item.classList.add("is-open");
  trigger.setAttribute("aria-expanded", "true");

  const slug = providerSlug(provider);
  const color = providerColor(provider);
  const tiers = providerTiers(provider);

  let panel = grid.querySelector(`.dir-tiers[data-provider="${CSS.escape(provider)}"]`);
  if (panel) {
    if (panel._removeTimer) {
      clearTimeout(panel._removeTimer);
      panel._removeTimer = null;
    }
    delete panel.dataset.closing;
    panel.inert = false;
  } else {
    panel = element("div", "dir-tiers");
    panel.dataset.provider = provider;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", provider + " plans");
    if (color) panel.style.setProperty("--provider", color);

    const list = element("ul", "dir-tier-list");
    for (const plan of tiers) {
      const li = element("li");
      const a = element("a", "dir-tier-link");
      a.href = slug ? `${slug}/#${planFragment(plan)}` : `#plan-${plans.indexOf(plan)}`;
      const name = element("span", "dir-tier-name", plan.name);
      if (isProvisional(plan)) {
        name.append(" ", element("span", "badge-provisional", "Provisional"));
      }
      const cost = element("span", "dir-tier-price", price(plan.pricePerMonth) + "/mo");
      a.append(name, cost);
      li.append(a);
      list.append(li);
    }
    panel.append(list);
    panel.hidden = true;
  }

  const cols = gridColumnCount(grid);
  const rowEnd = Math.min(items.length - 1, Math.floor(index / cols) * cols + cols - 1);
  items[rowEnd].after(panel);
  if (animate && window.BT) window.BT.show(panel, true);
  else panel.hidden = false;
}

function buildDirectory() {
  const grid = $("provider-grid");
  const providerNames = [...new Set(plans.map(p => p.provider))].sort(collator.compare);
  $("providers-label").textContent = `${providerNames.length} providers`;
  grid.replaceChildren();
  for (const provider of providerNames) {
    const tiers = providerTiers(provider);
    const slug = providerSlug(provider);
    const color = providerColor(provider);
    const item = element("div", "dir-item");
    item.setAttribute("role", "listitem");
    item.dataset.provider = provider;
    if (color) item.style.setProperty("--provider", color);

    const link = element("a", "dir-link");
    link.href = slug ? `${slug}/` : "#rankings";
    const info = element("span", "dir-info");
    info.append(
      element("span", "dir-name", provider),
      element("span", "dir-meta", tiers.length === 1
        ? `1 plan · ${price(tiers[0].pricePerMonth)}/mo`
        : `${tiers.length} plans`)
    );
    link.append(providerMark(provider), info);
    item.append(link);

    if (tiers.length > 1) {
      const btn = element("button", "dir-toggle");
      btn.type = "button";
      btn.dataset.provider = provider;
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", `Show ${provider} plans`);
      btn.innerHTML = iconSvg("chevron");
      btn.addEventListener("click", () => openProviderGroup(provider));
      item.append(btn);
    }
    grid.append(item);
  }
}

function addChartDetails(item, plan, planId) {
  const button = element("button", "chart-toggle");
  const panel = element("div", "chart-details");
  panel.id = "chart-" + planId;
  button.type = "button";
  button.dataset.planId = planId;
  button.setAttribute("aria-label", "Details for " + plan.name);
  button.setAttribute("aria-controls", panel.id);
  button.innerHTML = "Details" + iconSvg("chevron");
  const initiallyOpen = chartOpen.has(plan);
  button.setAttribute("aria-expanded", String(initiallyOpen));
  panel.hidden = !initiallyOpen;
  if (initiallyOpen) panel.append(planDetails(plan));
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    if (open) chartOpen.add(plan);
    else chartOpen.delete(plan);
    button.setAttribute("aria-expanded", String(open));
    if (open && !panel.firstChild) panel.append(planDetails(plan));
    if (window.BT) window.BT.show(panel, open);
    else panel.hidden = !open;
  });
  bindEscape(button, panel);
  item.append(button, panel);
}

function initChartControls() {
  // Inline disclosures keep the rankings in view as the estimates change.
  const controls = [$("filters-toggle"), $("mix-toggle")];
  for (const button of controls) {
    const panel = $(button.getAttribute("aria-controls"));
    button.addEventListener("click", event => {
      const opening = button.getAttribute("aria-expanded") !== "true";
      for (const other of controls) {
        const show = opening && button === other;
        const otherPanel = $(other.getAttribute("aria-controls"));
        other.setAttribute("aria-expanded", String(show));
        if (window.BT) window.BT.show(otherPanel, show);
        else otherPanel.hidden = !show;
      }
      syncCustomMix();
      if (opening && !event.detail) panel.querySelector("input, .filter-chip")?.focus();
    });
    bindEscape(button, panel);
  }
  for (const chip of filterChips) {
    chip.addEventListener("click", () => {
      const key = chip.dataset.filter;
      if (activeFilters.has(key)) activeFilters.delete(key);
      else activeFilters.add(key);
      drawChart();
    });
  }
  function resetFilters() {
    activeFilters.clear();
    drawChart();
    ($("chart-filters").hidden ? $("filters-toggle") : filterChips[0]).focus();
  }
  $("filter-reset").addEventListener("click", resetFilters);
  $("clear-filters").addEventListener("click", resetFilters);
}

function saveMix() {
  try {
    sessionStorage.setItem("tokens-mix", JSON.stringify(tokenMix));
  } catch {
    // History can still restore the mix if storage is restricted.
  }
}

function initTokenMix() {
  const inputs = [...document.querySelectorAll(".token-mix input")];
  let editing, keep, heldValue;

  function applyMix(mix) {
    tokenMix = mix;
    customMixActive = !mix.every((share, index) => share === defaultMix[index]);
    $("custom-mix").textContent = `${mix[0]}% cached · ${mix[1]}% fresh · ${mix[2]}% output`;
    $("mix-text").textContent = `${mix[0]}% cached · ${mix[1]}% fresh · ${mix[2]}% output`;
    syncCustomMix(false);
    inputs.forEach((input, i) => {
      const label = mix[i] + "%";
      input.value = mix[i];
      input.setAttribute("aria-valuetext", label);
      input.nextElementSibling.textContent = label;
    });
    // Keep object identities for open details, always scale from the original CSV values.
    plans.forEach((plan, i) => Object.assign(plan, estimatesAtMix(originalPlans[i], mix)));
    updateMethodEstimates();
  }

  function changeMix(mix) {
    applyMix(mix);
    saveMix();
    const animateValues = !dragActive;
    drawChart(animateValues);
    drawTable(animateValues);
  }

  function endDrag() {
    if (!dragActive) return;
    dragActive = false;
    $("rankings").classList.remove("is-dragging");
  }

  inputs.forEach((input, i) => {
    input.addEventListener("input", () => {
      // Hold the previously edited share as far as the new total allows.
      // Keep its starting value so reversing a drag restores the original split.
      if (editing !== i) {
        keep = editing ?? (i === 2 ? 1 : 2);
        heldValue = tokenMix[keep];
        editing = i;
      }
      const mix = [...tokenMix];
      mix[i] = input.valueAsNumber;
      mix[keep] = Math.min(heldValue, 100 - mix[i]);
      mix[3 - i - keep] = 100 - mix[i] - mix[keep];
      const dragging = input.matches(":active");
      if (dragging !== dragActive) {
        dragActive = dragging;
        $("rankings").classList.toggle("is-dragging", dragging);
      }
      changeMix(mix);
    });
    input.addEventListener("change", endDrag);
    input.addEventListener("pointerup", endDrag);
    input.addEventListener("pointercancel", endDrag);
    input.addEventListener("blur", endDrag);
  });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  $("mix-reset").addEventListener("click", () => {
    editing = undefined;
    endDrag();
    changeMix(defaultMix);
  });
  // Reload can retain an older history entry even after the last slider change.
  const saved = history.state?.home?.mix;
  applyMix(readStoredMix(validMix(saved) ? saved : defaultMix));
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    editing = undefined;
    applyMix(readStoredMix(tokenMix)); // The unit handler redraws next.
  });
}

// Reuse the labels, logos and disclosure panels while the sliders move.
const chartRows = new Map();
const wholeTokens = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function createChartRow(plan) {
  const item = element("li");
  const link = element("a", "chart-grid");
  const planId = "plan-" + plans.indexOf(plan);
  const slug = providerSlug(plan.provider);
  link.dataset.planId = planId;
  link.href = slug ? `${slug}/#${planFragment(plan)}` : "#" + planId;
  const color = providerColor(plan.provider);
  if (color) link.style.setProperty("--provider", color);
  if (plan.tokensPer5Best < 0) link.setAttribute("aria-describedby", "infinity-note");

  const label = planLabel(plan, "");
  if (isProvisional(plan)) {
    label.lastElementChild.append(" ", element("span", "badge-provisional", "Provisional"));
  }

  item.dataset.planId = planId;
  const position = element("span", "rank", "—");
  if (!plan.tokensPer5Best) position.setAttribute("aria-hidden", "true");
  const monthly = element("span", "monthly", price(plan.pricePerMonth));
  monthly.append(element("span", "unit", "/mo"));
  const track = element("span", "track");
  track.setAttribute("aria-hidden", "true");
  const range = element("span", "range extension");
  const solid = element("span", "solid");
  range.append(solid);
  track.append(range);

  const worst = element("span", "worst");
  const best = element("span", "best");
  const worstNum = element("span", "num", "—");
  const bestNum = element("span", "num", "—");
  worst.append(element("span", "sr", "Worst case "), worstNum);
  best.append(element("span", "sr", "Best case "), bestNum);

  const dest = element("span", "sr", ` Open ${plan.provider} page for ${plan.name}`);
  link.append(position, label, monthly, track, worst, best, dest);
  item.append(link);
  addChartDetails(item, plan, planId);
  return { item, link, position, range, solid, worst, best, worstNum, bestNum };
}

function drawChart(animateValues = Boolean(window.__unitAnimate)) {
  const filters = [...activeFilters].map(key => chartFilters[key]);
  const visible = plans.filter(plan => filters.every(matches => matches(plan)));
  for (const chip of filterChips) {
    chip.setAttribute("aria-pressed", String(activeFilters.has(chip.dataset.filter)));
  }
  $("filters-toggle").classList.toggle("has-filters", filters.length > 0);
  if (filters.length) {
    $("filter-total").textContent = String(filters.length);
    $("filter-count").textContent = `Showing ${visible.length} of ${plans.length} plans`;
  }
  $("filter-summary").toggleAttribute("data-open", filters.length > 0);
  const chartEmpty = $("chart-empty");
  if (window.BT) window.BT.show(chartEmpty, visible.length === 0);
  else chartEmpty.hidden = visible.length > 0;
  const chartNote = $("infinity-note");
  if (chartNote) {
    const showNote = visible.some(plan => plan.tokensPer5Best < 0);
    if (window.BT) window.BT.show(chartNote, showNote);
    else chartNote.hidden = !showNote;
  }

  const key = $("ranking").value;
  const ranked = sorted(visible, key, key.startsWith("tokens"));
  const finite = visible.filter(p => p.tokensPer5Best > 0);
  const scalePlans = finite.length ? finite : plans.filter(p => p.tokensPer5Best > 0);
  const step = Math.max(1, ...scalePlans.map(p => p.tokensPer5Best)) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(step || 1));
  const tick = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * magnitude >= step);
  const max = 4 * tick * magnitude;
  $("axis").replaceChildren(...[0, 1, 2, 3, 4].map(i => element("span", "", tokens(max * multiplier * i / 4))));
  $("bars").setAttribute("aria-label", "Plans sorted by " + $("ranking").selectedOptions[0].text);

  let rank = 0;
  const widths = [];
  const items = ranked.map(plan => {
    if (!chartRows.has(plan)) chartRows.set(plan, createChartRow(plan));
    const entry = chartRows.get(plan);
    const { item, link, position, range, solid } = entry;
    const hasEstimate = plan.tokensPer5Best !== 0;
    const isUnlimited = plan.tokensPer5Best < 0;
    const unitLabel = price(5 * multiplier);
    link.title = isUnlimited
      ? `∞* Unlimited tokens per ${unitLabel} (no published token cap). Open ${plan.name} on ${plan.provider}.`
      : hasEstimate
        ? `Worst case ${wholeTokens.format(plan.tokensPer5Worst * multiplier)}, best case ${wholeTokens.format(plan.tokensPer5Best * multiplier)} tokens per ${unitLabel}. Open ${plan.name} on ${plan.provider}.`
        : `No estimate available. Open ${plan.name} on ${plan.provider}.`;

    widths.push({
      range,
      solid,
      rangeWidth: isUnlimited ? "100%" : (plan.tokensPer5Best / max * 100) + "%",
      solidWidth: (plan.tokensPer5Worst / (plan.tokensPer5Best || 1) * 100) + "%"
    });
    position.textContent = hasEstimate ? String(++rank).padStart(2, "0") : "—";
    const worstText = tokenEstimate(plan.tokensPer5Worst);
    const bestText = tokenEstimate(plan.tokensPer5Best);
    if (animateValues && window.BT && window.BT.swap) {
      window.BT.swap(entry.worstNum, worstText);
      window.BT.swap(entry.bestNum, bestText);
    } else {
      // Swap on a fresh span when writing directly, so swap()'s memory never goes stale.
      for (const [key, text] of [["worstNum", worstText], ["bestNum", bestText]]) {
        if (entry[key].textContent === text) continue;
        const fresh = element("span", "num", text);
        entry[key].replaceWith(fresh);
        entry[key] = fresh;
      }
    }
    return item;
  });
  const bars = $("bars");
  const existing = [...bars.children].filter(el => !el.hasAttribute("data-bt-ghost"));
  const wanted = new Set(items);
  for (const el of existing) if (!wanted.has(el)) el.remove();
  let ref = null;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    let next = item.nextElementSibling;
    while (next && next.hasAttribute("data-bt-ghost")) next = next.nextElementSibling;
    if (item.parentElement !== bars || next !== ref) bars.insertBefore(item, ref);
    ref = item;
  }
  // Set bar widths after the rows are in their places, so the width transition runs on stable rows.
  for (const { range, solid, rangeWidth, solidWidth } of widths) {
    range.style.width = rangeWidth;
    solid.style.width = solidWidth;
  }
}

const fields = [
  ["name", "Plan"],
  ["pricePerMonth", "Monthly", price],
  ["tokensPer5Worst", "Worst case", tokenEstimate],
  ["tokensPer5Best", "Best case", tokenEstimate],
  ["yearlyDiscount", "Yearly discount"],
  ["lastChecked", "Last checked", date],
  ["source", "Provider site"]
];

const extraFields = [
  ["weeklyCap", "Usage limits"],
  ["tps", "Speed (tokens/s)"],
  ["notes", "Notes"]
];

const sortWrapShowing = new WeakMap();

function showSortWrap(on) {
  const el = $("table-sort-wrap");
  const running = sortWrapShowing.get(el);
  if (running ? running.on === on : !el.hidden === on) return;
  const pace = motionPace();
  if (!window.BT || matchMedia("(prefers-reduced-motion: reduce)").matches || pace <= .01) {
    running?.move.cancel();
    sortWrapShowing.delete(el);
    el.hidden = !on;
    return;
  }
  const wasHidden = el.hidden;
  const computed = getComputedStyle(el);
  const curW = wasHidden ? 0 : el.getBoundingClientRect().width;
  const curH = wasHidden ? 0 : el.getBoundingClientRect().height;
  const curOpacity = wasHidden ? 0 : parseFloat(computed.opacity);
  const curMarginInline = wasHidden ? 0 : parseFloat(computed.marginInlineStart) || 0;
  const curMarginBlock = wasHidden ? 0 : parseFloat(computed.marginBlockStart) || 0;
  running?.move.cancel();
  sortWrapShowing.delete(el);
  el.hidden = false;
  const grid = matchMedia("(max-width: 1020px)").matches;
  const toolbarStyle = getComputedStyle(el.parentElement);
  const gap = parseFloat(grid ? toolbarStyle.rowGap : toolbarStyle.columnGap) || 20;
  const full = el.getBoundingClientRect();
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--bt-ease").trim() || "cubic-bezier(.2, .7, .2, 1)";
  let frames;
  if (grid) {
    const openFrame = { height: full.height + "px", marginTop: "0px", opacity: 1, overflow: "clip", boxSizing: "border-box" };
    const shutFrame = { height: "0px", marginTop: -gap + "px", opacity: 0, overflow: "clip", boxSizing: "border-box" };
    const from = { height: curH + "px", marginTop: curMarginBlock + "px", opacity: curOpacity, overflow: "clip", boxSizing: "border-box" };
    frames = on ? [wasHidden ? shutFrame : from, openFrame] : [from, shutFrame];
  } else {
    const openFrame = { width: full.width + "px", marginLeft: "0px", opacity: 1, overflow: "clip", boxSizing: "border-box" };
    const shutFrame = { width: "0px", marginLeft: -gap + "px", opacity: 0, overflow: "clip", boxSizing: "border-box" };
    const from = { width: curW + "px", marginLeft: curMarginInline + "px", opacity: curOpacity, overflow: "clip", boxSizing: "border-box" };
    frames = on ? [wasHidden ? shutFrame : from, openFrame] : [from, shutFrame];
  }
  const move = el.animate(frames, { duration: 200 * pace, easing: ease });
  sortWrapShowing.set(el, { on, move });
  move.onfinish = () => {
    if (sortWrapShowing.get(el)?.move !== move) return;
    sortWrapShowing.delete(el);
    el.hidden = !on;
  };
}

const plansBodyShowing = new WeakMap();

function showPlansBody(on) {
  const el = $("plans-body");
  const running = plansBodyShowing.get(el);
  if (running ? running.on === on : !el.hidden === on) return;
  const pace = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bt-pace")) || 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!window.BT || reduced || pace <= .01) {
    running?.move.cancel();
    plansBodyShowing.delete(el);
    el.hidden = !on;
    return;
  }
  const currentHeight = el.hidden ? 0 : el.getBoundingClientRect().height;
  const currentOpacity = el.hidden ? 0 : getComputedStyle(el).opacity;
  running?.move.cancel();
  plansBodyShowing.delete(el);
  el.hidden = false;
  const full = el.getBoundingClientRect().height;
  const top = el.getBoundingClientRect().top;
  const footer = document.querySelector("footer");
  const cap = Math.max(160, innerHeight - top + (footer?.getBoundingClientRect().height || 0) + 48);
  const openHeight = Math.min(full, cap);
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--bt-ease").trim() || "cubic-bezier(.2, .7, .2, 1)";
  const shown = { height: openHeight + "px", opacity: 1, overflow: "clip", boxSizing: "border-box" };
  const hiddenState = { height: 0, minHeight: 0, paddingBlock: 0, marginBlock: 0, borderBlockWidth: 0, opacity: 0, overflow: "clip", boxSizing: "border-box" };
  const now = { ...shown, height: currentHeight + "px", opacity: currentOpacity };
  const move = el.animate(on ? [now, shown] : [now, hiddenState], { duration: 280 * pace, easing: ease });
  plansBodyShowing.set(el, { on, move });
  move.onfinish = () => {
    if (plansBodyShowing.get(el)?.move !== move) return;
    plansBodyShowing.delete(el);
    el.hidden = !on;
  };
}

function setPlansOpen(open, animate = true) {
  plansOpen = Boolean(open);
  $("plans-toggle").setAttribute("aria-expanded", String(plansOpen));
  const body = $("plans-body");
  const sortWrap = $("table-sort-wrap");
  if (animate && window.BT) {
    showSortWrap(plansOpen);
    showPlansBody(plansOpen);
  } else {
    sortWrapShowing.get(sortWrap)?.move.cancel();
    sortWrapShowing.delete(sortWrap);
    plansBodyShowing.get(body)?.move.cancel();
    plansBodyShowing.delete(body);
    sortWrap.hidden = !plansOpen;
    body.hidden = !plansOpen;
  }
}

function changeSort(key) {
  tableSort.descending = tableSort.key === key ? !tableSort.descending : ["lastChecked", "tokensPer5Worst", "tokensPer5Best"].includes(key);
  tableSort.key = key;
  drawTable();
}

function initTable() {
  for (const [key, label] of fields) {
    const th = element("th", key);
    th.scope = "col";
    if (key === "source") {
      th.textContent = label;
    } else {
      const button = element("button", "", label);
      button.type = "button";
      button.addEventListener("click", () => changeSort(key));
      th.append(button);
      $("table-sort").add(new Option(label, key));
    }
    $("columns").append(th);
  }
  for (const [key, label] of extraFields) $("table-sort").add(new Option(label, key));
  $("table-sort").addEventListener("change", event => changeSort(event.target.value));
  $("direction").addEventListener("click", () => changeSort(tableSort.key));
  $("plans-toggle").addEventListener("click", () => setPlansOpen(!plansOpen));
  $("search").addEventListener("input", () => {
    if ($("search").value.trim() && !plansOpen) setPlansOpen(true);
    drawTable();
  });
  $("clear").addEventListener("click", () => {
    $("search").value = "";
    drawTable();
    $("search").focus();
  });
}

function revealPlan(id) {
  if (!plansOpen) setPlansOpen(true, false);
  if (!$(id)) {
    $("search").value = "";
    drawTable();
  }
  const row = $(id);
  const button = row?.querySelector(".expand");
  if (button?.getAttribute("aria-expanded") === "false") button.click();
  if (row) row.scrollIntoView({ block: "nearest" });
  if (button) button.focus();
}

const tableRows = new Map();

function createTableRow(plan) {
  const planId = "plan-" + plans.indexOf(plan);
  const row = document.createElement("tr");
  row.id = planId;
  row.dataset.planId = planId;
  row.tabIndex = -1;
  const info = element("tr", "more");
  const body = element("div", "more-body");
  body.id = planId + "-info";
  body.hidden = true;
  const cell = element("td");
  cell.colSpan = fields.length;
  cell.append(body);
  info.append(cell);
  const button = element("button", "expand");
  button.setAttribute("aria-controls", body.id);
  bindEscape(button, body);
  button.type = "button";
  button.innerHTML = iconSvg("chevron");
  const label = planLabel(plan, "");
  if (isProvisional(plan)) {
    label.lastElementChild.append(" ", element("span", "badge-provisional", "Provisional"));
  }
  button.append(label, element("span", "sr", " usage limits, speed and notes"));
  button.setAttribute("aria-expanded", "false");
  info.dataset.planId = planId;
  const entry = { row, info, body, button, plan, cells: {}, tokenNums: {} };
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    if (open) expandedPlans.add(plan);
    else expandedPlans.delete(plan);
    setExpanded(entry, open);
  });
  for (const [key, labelText, format] of fields) {
    const cell = element(key === "name" ? "th" : "td", key);
    cell.dataset.label = labelText;
    if (key === "name") {
      cell.scope = "row";
      cell.append(button);
    } else if (key === "source" && /^https?:\/\//i.test(plan.source)) {
      cell.append(sourceLink(plan));
    } else if (key === "tokensPer5Worst" || key === "tokensPer5Best") {
      const num = element("span", "num", tokenEstimate(plan[key]));
      cell.append(num);
      entry.tokenNums[key] = num;
    } else {
      cell.textContent = (format ? format(plan[key]) : plan[key]) || "—";
    }
    row.append(cell);
    entry.cells[key] = cell;
  }
  updateTableRowTokens(entry, plan);
  tableRows.set(plan, entry);
  return entry;
}

function updateTableRowTokens(entry, plan, animate = false) {
  const tableVisible = plansOpen && !$("plans-body").hidden;
  for (const key of ["tokensPer5Worst", "tokensPer5Best"]) {
    const text = tokenEstimate(plan[key]);
    if (animate && tableVisible && window.BT?.swap) {
      window.BT.swap(entry.tokenNums[key], text);
    } else if (entry.tokenNums[key].textContent !== text) {
      // Swap on a fresh span when writing directly, so swap()'s memory never goes stale.
      const fresh = element("span", "num", text);
      entry.tokenNums[key].replaceWith(fresh);
      entry.tokenNums[key] = fresh;
    }
    if (plan[key] < 0) entry.cells[key].setAttribute("aria-describedby", "infinity-note-table");
    else entry.cells[key].removeAttribute("aria-describedby");
  }
}

function setExpanded(entry, expanded, animate = true) {
  entry.button.setAttribute("aria-expanded", String(expanded));
  if (expanded && !entry.body.firstChild) {
    entry.body.append(planDetails(entry.plan));
  }
  if (animate && window.BT) window.BT.show(entry.body, expanded);
  else entry.body.hidden = !expanded;
}

let tableWrapAnim = null;

function drawTable(animateValues = Boolean(window.__unitAnimate)) {
  const query = $("search").value.trim().toLowerCase();
  const matches = values => values.join(" ").toLowerCase().includes(query);
  const inDetails = new Set();
  const visible = plans.filter(plan => {
    if (matches([
      plan.provider,
      Array.isArray(plan.models) ? plan.models.join(", ") : (plan.models || ""),
      ...fields.map(([key, , format]) => format ? format(plan[key]) : plan[key])
    ])) return true;
    if (matches([plan.weeklyCap || "", plan.rateLimit || "", plan.concurrentLimit || "", userReportText(plan),
      plan.tpsOfficial || "", plan.tpsLive || "", plan.tpsReported || "", plan.notes || ""])) {
      inDetails.add(plan);
      return true;
    }
    return false;
  });
  const { key, descending } = tableSort;
  for (const th of $("columns").children) {
    if (th.className === key) th.setAttribute("aria-sort", descending ? "descending" : "ascending");
    else th.removeAttribute("aria-sort");
  }
  const tableNote = $("infinity-note-table");
  if (tableNote) {
    const showNote = visible.some(plan => plan.tokensPer5Best < 0);
    if (window.BT) window.BT.show(tableNote, showNote);
    else tableNote.hidden = !showNote;
  }
  $("matches").textContent = `${visible.length} of ${plans.length} plans`;
  const empty = $("empty");
  if (window.BT) window.BT.show(empty, visible.length === 0);
  else empty.hidden = visible.length > 0;
  $("table-sort").value = key;
  const directionText = descending ? "Descending ↓" : "Ascending ↑";
  const direction = $("direction");
  if (direction.textContent !== directionText) {
    if (chartValuesReady && window.BT?.swap) window.BT.swap(direction, directionText);
    else direction.textContent = directionText;
  }
  const rows = $("rows");
  const orderedNodes = [];
  for (const plan of sorted(visible, key, descending)) {
    const entry = tableRows.get(plan) || createTableRow(plan);
    updateTableRowTokens(entry, plan, animateValues);
    const shouldOpen = inDetails.has(plan) || expandedPlans.has(plan);
    const isOpen = entry.button.getAttribute("aria-expanded") === "true";
    if (shouldOpen !== isOpen) setExpanded(entry, shouldOpen, false);
    orderedNodes.push(entry.row, entry.info);
  }
  // Keep row elements and animate them by hand: a table row ghost must keep its column widths.
  if (tableLightRow && !tableLightRow.isConnected) moveTableLight(null);
  const wrap = $("table-wrap");
  const current = [...rows.children];
  const currentRects = new Map();
  for (const el of current) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) currentRects.set(el, r);
  }
  const oldHeight = wrap.getBoundingClientRect().height;
  const planned = new Set(orderedNodes);
  const pace = motionPace();
  const motion = tableMotionEnabled && Boolean(window.BT) && pace > .01 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--bt-ease").trim() || "cubic-bezier(.2, .7, .2, 1)";
  const lightRow = tableLightRow;
  if (motion) {
    const wrapRect = wrap.getBoundingClientRect();
    const removed = current.filter(el => !planned.has(el) && currentRects.has(el)).map(el => ({ el, rect: currentRects.get(el) }));
    let group = [];
    const flushGhost = () => {
      if (!group.length) return;
      const first = group[0];
      const last = group[group.length - 1];
      const ghost = document.createElement("table");
      ghost.className = "row-ghost";
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      const cols = [...first.el.children].map(c => c.getBoundingClientRect().width).filter(width => width > 0);
      if (cols.length) {
        const colgroup = document.createElement("colgroup");
        for (const width of cols) {
          const col = document.createElement("col");
          col.style.width = width + "px";
          colgroup.append(col);
        }
        ghost.append(colgroup);
      }
      const tbody = document.createElement("tbody");
      for (const { el } of group) {
        const clone = el.cloneNode(true);
        for (const node of [clone, ...clone.querySelectorAll("[id]")]) node.removeAttribute("id");
        tbody.append(clone);
      }
      ghost.append(tbody);
      ghost.style.left = first.rect.left - wrapRect.left + "px";
      ghost.style.top = first.rect.top - wrapRect.top + "px";
      ghost.style.width = first.rect.width + "px";
      ghost.style.height = last.rect.bottom - first.rect.top + "px";
      wrap.append(ghost);
      const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 168 * pace, easing: ease, fill: "forwards" });
      fade.onfinish = () => ghost.remove();
      group = [];
    };
    for (const item of removed) {
      const prev = group[group.length - 1];
      if (prev && Math.abs(item.rect.top - prev.rect.bottom) < 1 && Math.abs(item.rect.left - prev.rect.left) < 1 && Math.abs(item.rect.width - prev.rect.width) < 1) {
        group.push(item);
      } else {
        flushGhost();
        group.push(item);
      }
    }
    flushGhost();
  }
  for (const el of current) for (const animation of el.getAnimations()) animation.cancel();
  tableWrapAnim?.cancel();
  tableWrapAnim = null;
  const existing = [...rows.children];
  for (const el of existing) if (!planned.has(el)) el.remove();
  let ref = null;
  for (let i = orderedNodes.length - 1; i >= 0; i--) {
    const node = orderedNodes[i];
    if (node.parentElement !== rows || node.nextElementSibling !== ref) rows.insertBefore(node, ref);
    ref = node;
  }
  if (motion) {
    const newRects = new Map();
    for (const node of orderedNodes) {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) newRects.set(node, r);
    }
    for (const node of orderedNodes) {
      const next = newRects.get(node);
      if (!next) continue;
      const previous = currentRects.get(node);
      if (previous) {
        const dx = previous.left - next.left;
        const dy = previous.top - next.top;
        if (Math.hypot(dx, dy) > 1) {
          node.animate([{ translate: `${dx}px ${dy}px` }, { translate: "none" }], { duration: 280 * pace, easing: ease });
        }
      } else {
        node.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "none" }], {
          duration: 220 * pace, easing: ease, delay: currentRects.size ? 50 * pace : 0, fill: "backwards"
        });
      }
    }
    const newHeight = wrap.getBoundingClientRect().height;
    if (Math.abs(newHeight - oldHeight) > 1.5) {
      const top = wrap.getBoundingClientRect().top;
      const footer = document.querySelector("footer");
      const cap = Math.max(180, innerHeight - top + (footer?.getBoundingClientRect().height || 0) + 48);
      const target = newHeight > oldHeight ? Math.min(newHeight, cap) : newHeight;
      tableWrapAnim = wrap.animate(
        [{ height: oldHeight + "px", overflow: "clip", boxSizing: "border-box" }, { height: target + "px", overflow: "clip", boxSizing: "border-box" }],
        { duration: 280 * pace, easing: ease }
      );
      tableWrapAnim.onfinish = () => {
        if (tableWrapAnim) tableWrapAnim = null;
        if (lightRow && lightRow.isConnected) refreshTableLight();
      };
    }
  }
  if (lightRow && lightRow.isConnected) refreshTableLight();
}

let tableLightRow = null;

function tableLightPosition(row) {
  const wrap = $("table-wrap");
  const rowRect = row.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  return { y: rowRect.top - wrapRect.top + wrap.scrollTop, h: rowRect.height };
}

function refreshTableLight() {
  const light = $("table-light");
  if (!light || !tableLightRow || !tableLightRow.isConnected || !light.classList.contains("is-on")) return;
  const { y, h } = tableLightPosition(tableLightRow);
  light.style.setProperty("--y", y + "px");
  light.style.setProperty("--h", h + "px");
}

function moveTableLight(row) {
  const light = $("table-light");
  const wrap = $("table-wrap");
  if (!light || !wrap) return;
  if (row === tableLightRow) return;
  tableLightRow = row;
  if (!row) {
    light.classList.remove("is-on");
    return;
  }
  const { y, h } = tableLightPosition(row);
  const wasOn = light.classList.contains("is-on");
  const fading = !wasOn && parseFloat(getComputedStyle(light).opacity) > .05;
  light.style.setProperty("--y", y + "px");
  light.style.setProperty("--h", h + "px");
  if (!wasOn && !fading) void light.offsetHeight;
  light.classList.add("is-on");
}

function setPairedHighlight(planId) {
  const bars = $("bars");
  if (!planId) {
    moveTableLight(null);
    window.BT?.shine(bars);
    return;
  }
  const row = $("rows").querySelector(`tr[data-plan-id="${CSS.escape(planId)}"]:not(.more)`);
  moveTableLight(row);
  const barLink = bars.querySelector(`[data-plan-id="${CSS.escape(planId)}"]`);
  const li = barLink?.closest("li");
  if (li && window.BT) window.BT.shine(bars, li);
}

function bindPairedHighlight() {
  for (const container of [$("bars"), $("rows")]) {
    container.addEventListener("pointerover", event => {
      if (event.pointerType === "touch") return;
      const target = event.target.closest("[data-plan-id]");
      if (target) setPairedHighlight(target.dataset.planId);
    });
    container.addEventListener("pointerout", event => {
      if (event.pointerType === "touch") return;
      const target = event.target.closest("[data-plan-id]");
      if (!target) return;
      const next = event.relatedTarget?.closest?.("[data-plan-id]");
      if (!next) setPairedHighlight(null);
    });
    container.addEventListener("focusin", event => {
      if (!event.target.matches(":focus-visible")) return;
      const target = event.target.closest("[data-plan-id]");
      if (target) setPairedHighlight(target.dataset.planId);
    });
    container.addEventListener("focusout", event => {
      const target = event.target.closest("[data-plan-id]");
      if (!target) return;
      const next = event.relatedTarget?.closest?.("[data-plan-id]");
      if (!next) setPairedHighlight(null);
    });
  }
  const wrap = $("table-wrap");
  if (wrap && "ResizeObserver" in window) new ResizeObserver(refreshTableLight).observe(wrap);
  window.addEventListener("resize", refreshTableLight);
}

function openMethodology(focusSummary = true, animate = true) {
  setFoldOpen($("methodology"), true, animate);
  $("methodology").scrollIntoView({ block: "start" });
  if (focusSummary) $("methodology-summary").focus();
}

function handleHash(hash, animate = true) {
  const target = (hash || "").replace(/^#/, "");
  if (!target) return;
  if (target === "providers") {
    setFoldOpen($("providers"), true, animate);
    $("providers").scrollIntoView({ block: "start" });
    $("providers-summary").focus();
    return;
  }
  if (target === "methodology") {
    openMethodology(true, animate);
    return;
  }
  if (target === "plans") {
    setPlansOpen(true, animate);
    $("plans").scrollIntoView({ block: "start" });
    $("plans-toggle").focus();
    return;
  }
  if (/^plan-\d+$/.test(target)) {
    revealPlan(target);
    return;
  }
  $(target)?.scrollIntoView();
}

function saveHomeState() {
  saveMix();
  try {
    history.replaceState({
      home: {
        search: $("search").value,
        ranking: $("ranking").value,
        mix: tokenMix,
        filters: [...activeFilters],
        tableSort: { ...tableSort },
        providersOpen: $("providers").classList.contains("fold-open"),
        openProvider,
        chartOpen: [...chartOpen].map(p => plans.indexOf(p)),
        plansOpen,
        scrollY: window.scrollY
      }
    }, "");
  } catch {
    // Ignore history API restrictions.
  }
}

function restoreHomeState() {
  const state = history.state?.home;
  if (!state) return false;
  $("ranking").value = state.ranking || "tokensPer5Worst";
  for (const key of state.filters || []) if (Object.hasOwn(chartFilters, key)) activeFilters.add(key);
  if (state.tableSort && state.tableSort.key !== "models") {
    tableSort.key = state.tableSort.key || "tokensPer5Worst";
    tableSort.descending = Boolean(state.tableSort.descending);
  }
  $("search").value = state.search || "";
  if (state.providersOpen) {
    setFoldOpen($("providers"), true, false);
    if (state.openProvider) openProviderGroup(state.openProvider, false);
  }
  setPlansOpen(Boolean(state.plansOpen || $("search").value.trim()), false);
  drawChart();
  drawTable();
  if (typeof state.scrollY === "number") {
    requestAnimationFrame(() => window.scrollTo(0, state.scrollY));
  }
  return true;
}

// A dotted swell behind the local whale mark. Only the curve changes between rows.
function drawWaves() {
  const group = $("waves");
  for (let i = 0; i < 36; i++) {
    const path = document.createElementNS(group.namespaceURI, "path");
    path.setAttribute("d", `M0 ${202 + i * 2} C175 ${236 - i * 4} 239 ${80 + i * 5} 385 ${176 + i * 2} S620 ${42 + i * 3} 770 ${91 + i * 4}`);
    path.setAttribute("stroke-width", 1.7 - i * .016);
    path.setAttribute("stroke-dasharray", ".1 5");
    path.setAttribute("opacity", .85 - i * .017);
    group.append(path);
  }
}

async function init() {
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--bt-pace", "0.001");
  await motionReady;
  drawWaves();
  try {
    const response = await fetch("data.json", { cache: "no-store" });
    if (!response.ok) throw new Error(response.statusText);
    originalPlans = await response.json();
    plans = originalPlans.map(plan => ({ ...plan }));
    if (!plans.length) throw new Error("No plans");
    initTokenMix();
    const latest = plans.map(p => p.lastChecked).sort().pop();
    $("count").textContent = plans.length + " plans · " + new Set(plans.map(p => p.provider)).size + " providers";
    $("checked").textContent = date(latest);
    buildDirectory();
    $("providers").addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      if (openProvider) closeProviderGroup(true);
      else {
        setFoldOpen($("providers"), false, true);
        $("providers-summary").focus();
      }
    });
    initChartControls();
    initTracking();
    $("ranking").addEventListener("change", () => drawChart());
    for (const link of document.querySelectorAll('a[href="#providers"]')) {
      link.addEventListener("click", () => handleHash("#providers"));
    }
    for (const link of document.querySelectorAll('a[href="#methodology"]')) {
      link.addEventListener("click", event => {
        event.preventDefault();
        history.replaceState(history.state, "", "#methodology");
        openMethodology(true);
      });
    }
    for (const link of document.querySelectorAll('a[href="#plans"]')) {
      link.addEventListener("click", () => setPlansOpen(true));
    }
    initTable();
    bindPairedHighlight();
    // Restore disclosures before the first unit redraw creates the chart rows.
    for (const index of history.state?.home?.chartOpen || []) if (plans[index]) chartOpen.add(plans[index]);
    bindUnitControls(animate => {
      const notesUnit = $("notes-unit");
      if (notesUnit) {
        const show = multiplier !== 1;
        if (!animate || !window.BT) notesUnit.hidden = !show;
        else {
          const hint = notesUnit.closest(".table-hint");
          if (hint) window.BT.grow(hint, () => { notesUnit.hidden = !show; });
          else notesUnit.hidden = !show;
        }
      }
      drawChart();
      drawTable();
    });
    $("download").disabled = false;
    $("download").addEventListener("click", () => downloadCSV(originalPlans));
    $("rankings").hidden = $("plans").hidden = false;

    const restored = restoreHomeState();
    if (!restored && location.hash) handleHash(location.hash, false);
    setFlows(true);
    chartValuesReady = true;

    window.addEventListener("hashchange", () => handleHash(location.hash, true));
    window.addEventListener("pagehide", saveHomeState);
    document.addEventListener("click", event => {
      const a = event.target.closest("a[href]");
      const href = a?.getAttribute("href") || "";
      if (a && (href.startsWith("/") || (href.includes("/") && !href.startsWith("#") && !href.startsWith("http")))) saveHomeState();
    });
  } catch (error) {
    console.error(error);
    $("meta").textContent = "Plans unavailable";
    $("error").hidden = false;
    $("error").textContent = location.protocol === "file:"
      ? "Open the site through a local static server so the browser can load data.json."
      : "We couldn’t load these plans. Reload the page to try again.";
  } finally {
    void document.body.offsetHeight;
    rootStyle.removeProperty("--bt-pace");
  }
}

init();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("offline.js").catch(() => {
    // Storage policies can disable offline reloads. The open page still works.
  });
}
