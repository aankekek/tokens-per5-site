"use strict";

const chartOpen = new Set();
const expandedPlans = new Set();
const tableSort = { key: "tokensPer5Worst", descending: true };
let openProvider = null;
let plansOpen = false;
let lastSortAt = 0;
let originalPlans = [];
let tokenMix = defaultMix;

// Flatten structured user reports for search; absent reports contribute "".
function userReportText(plan) {
  if (!Array.isArray(plan?.userReports)) return "";
  return plan.userReports
    .map(report => report && typeof report === "object"
      ? [report.source, report.date, report.url, report.summary].filter(v => typeof v === "string").join(" ")
      : "")
    .join(" ");
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

function closeProviderGroup(returnFocus = false) {
  const grid = $("provider-grid");
  const panel = grid.querySelector(".dir-tiers");
  const prevTrigger = openProvider ? grid.querySelector(`.dir-toggle[data-provider="${CSS.escape(openProvider)}"]`) : null;
  const focusInside = panel && panel.contains(document.activeElement);
  if (panel) panel.remove();
  for (const item of grid.querySelectorAll(".dir-item.is-open")) item.classList.remove("is-open");
  for (const btn of grid.querySelectorAll(".dir-toggle[aria-expanded='true']")) btn.setAttribute("aria-expanded", "false");
  openProvider = null;
  if ((returnFocus || focusInside) && prevTrigger) prevTrigger.focus();
}

function openProviderGroup(provider) {
  const grid = $("provider-grid");
  if (openProvider === provider) {
    closeProviderGroup(true);
    return;
  }
  closeProviderGroup(false);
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

  const panel = element("div", "dir-tiers");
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

  const cols = gridColumnCount(grid);
  const rowEnd = Math.min(items.length - 1, Math.floor(index / cols) * cols + cols - 1);
  items[rowEnd].after(panel);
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
  function show(open) {
    button.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
    if (open && !panel.firstChild) panel.append(planDetails(plan));
  }
  show(chartOpen.has(plan));
  button.addEventListener("click", () => {
    if (panel.hidden) chartOpen.add(plan);
    else chartOpen.delete(plan);
    show(panel.hidden);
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
      const opening = panel.hidden;
      for (const other of controls) {
        const show = opening && button === other;
        $(other.getAttribute("aria-controls")).hidden = !show;
        other.setAttribute("aria-expanded", String(show));
      }
      if (opening && !event.detail) panel.querySelector("input, .filter-chip").focus();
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
  const shares = [$("cached-share"), $("fresh-share"), $("output-share")];
  let editing, keep, heldValue;

  function applyMix(mix) {
    tokenMix = mix;
    $("custom-mix").hidden = mix.every((share, index) => share === defaultMix[index]);
    $("custom-mix").textContent = `${mix[0]}% cached · ${mix[1]}% fresh · ${mix[2]}% output`;
    inputs.forEach((input, i) => {
      const label = mix[i] + "%";
      input.value = mix[i];
      input.setAttribute("aria-valuetext", label);
      input.nextElementSibling.textContent = shares[i].textContent = label;
    });
    // Keep object identities for open details, always scale from the original CSV values.
    plans.forEach((plan, i) => Object.assign(plan, estimatesAtMix(originalPlans[i], mix)));
    updateMethodEstimates();
  }

  function changeMix(mix, animate) {
    applyMix(mix);
    saveMix();
    drawChart(animate);
    drawTable(true);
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
      changeMix(mix, input.matches(":active"));
    });
  });
  $("mix-reset").addEventListener("click", event => {
    editing = undefined;
    changeMix(defaultMix, event.detail > 0);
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

  const worst = element("span", "worst", "—");
  const best = element("span", "best", "—");
  worst.prepend(element("span", "sr", "Worst case "));
  best.prepend(element("span", "sr", "Best case "));

  const dest = element("span", "sr", ` Open ${plan.provider} page for ${plan.name}`);
  link.append(position, label, monthly, track, worst, best, dest);
  item.append(link);
  addChartDetails(item, plan, planId);
  return { item, link, position, range, solid, worst, best };
}

function drawChart(animateSort = false) {
  const filters = [...activeFilters].map(key => chartFilters[key]);
  const visible = plans.filter(plan => filters.every(matches => matches(plan)));
  for (const chip of filterChips) {
    chip.setAttribute("aria-pressed", String(activeFilters.has(chip.dataset.filter)));
  }
  $("filter-count").hidden = $("filter-reset").hidden = !filters.length;
  $("filter-total").hidden = !filters.length;
  $("filter-total").textContent = filters.length;
  $("filter-count").textContent = filters.length ? `Showing ${visible.length} of ${plans.length} plans` : "";
  $("chart-empty").hidden = visible.length > 0;
  const chartNote = $("infinity-note");
  if (chartNote) chartNote.hidden = !visible.some(plan => plan.tokensPer5Best < 0);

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

  const now = performance.now();
  const shouldAnimate = animateSort && !reducedMotion() && (now - lastSortAt > 250);
  if (animateSort) lastSortAt = now;

  const prevTop = new Map();
  if (shouldAnimate) {
    for (const li of $("bars").children) {
      const id = li.firstElementChild?.dataset.planId;
      if (id) prevTop.set(id, li.getBoundingClientRect().top);
    }
  }

  let rank = 0;
  const items = ranked.map(plan => {
    if (!chartRows.has(plan)) chartRows.set(plan, createChartRow(plan));
    const { item, link, position, range, solid, worst, best } = chartRows.get(plan);
    const hasEstimate = plan.tokensPer5Best !== 0;
    const isUnlimited = plan.tokensPer5Best < 0;
    const unitLabel = price(5 * multiplier);
    link.title = isUnlimited
      ? `∞* Unlimited tokens per ${unitLabel} (no published token cap). Open ${plan.name} on ${plan.provider}.`
      : hasEstimate
        ? `Worst case ${wholeTokens.format(plan.tokensPer5Worst * multiplier)}, best case ${wholeTokens.format(plan.tokensPer5Best * multiplier)} tokens per ${unitLabel}. Open ${plan.name} on ${plan.provider}.`
        : `No estimate available. Open ${plan.name} on ${plan.provider}.`;

    range.style.width = isUnlimited ? "100%" : (plan.tokensPer5Best / max * 100) + "%";
    solid.style.width = (plan.tokensPer5Worst / (plan.tokensPer5Best || 1) * 100) + "%";
    position.textContent = hasEstimate ? String(++rank).padStart(2, "0") : "—";
    worst.lastChild.data = tokenEstimate(plan.tokensPer5Worst);
    best.lastChild.data = tokenEstimate(plan.tokensPer5Best);
    return item;
  });
  const bars = $("bars");
  if (bars.childElementCount !== items.length || items.some((item, i) => bars.children[i] !== item)) {
    bars.replaceChildren(...items);
  }

  if (shouldAnimate && prevTop.size) {
    for (const li of $("bars").children) {
      const id = li.firstElementChild?.dataset.planId;
      const oldY = prevTop.get(id);
      if (oldY === undefined) continue;
      const deltaY = oldY - li.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 1) continue;
      li.style.transform = `translateY(${deltaY}px)`;
      li.style.transition = "none";
      requestAnimationFrame(() => {
        li.style.transition = "transform 180ms ease-out";
        li.style.transform = "";
      });
    }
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

function setPlansOpen(open) {
  plansOpen = Boolean(open);
  $("plans-toggle").setAttribute("aria-expanded", String(plansOpen));
  $("plans-body").hidden = !plansOpen;
  $("table-sort-wrap").hidden = !plansOpen;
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
  if (!plansOpen) setPlansOpen(true);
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

function setExpanded(info, button, plan, expanded) {
  button.setAttribute("aria-expanded", String(expanded));
  info.hidden = !expanded;
  if (expanded && !info.firstChild) {
    const cell = element("td");
    cell.colSpan = fields.length;
    cell.append(planDetails(plan));
    info.append(cell);
  }
}

function drawTable(mixChanged = false) {
  const query = $("search").value.trim().toLowerCase();
  // A search can match a formatted token value, so run the full search when active.
  if (mixChanged && !query && $("rows").childElementCount === plans.length * 2) {
    const rows = $("rows");
    const ordered = sorted(plans, tableSort.key, tableSort.descending);
    const pairs = ordered.flatMap(plan => {
      const row = $("plan-" + plans.indexOf(plan));
      row.querySelector(".tokensPer5Worst").textContent = tokenEstimate(plan.tokensPer5Worst);
      row.querySelector(".tokensPer5Best").textContent = tokenEstimate(plan.tokensPer5Best);
      return [row, row.nextElementSibling];
    });
    if (pairs.some((row, i) => rows.children[i] !== row)) rows.replaceChildren(...pairs);
    const tableNoteFast = $("infinity-note-table");
    if (tableNoteFast) tableNoteFast.hidden = !plans.some(plan => plan.tokensPer5Best < 0);
    return;
  }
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
  if (tableNote) tableNote.hidden = !visible.some(plan => plan.tokensPer5Best < 0);
  $("matches").textContent = `${visible.length} of ${plans.length} plans`;
  $("empty").hidden = visible.length > 0;
  $("table-sort").value = key;
  $("direction").textContent = descending ? "Descending ↓" : "Ascending ↑";
  $("rows").replaceChildren();
  for (const plan of sorted(visible, key, descending)) {
    const row = document.createElement("tr");
    const planId = "plan-" + plans.indexOf(plan);
    row.id = planId;
    row.dataset.planId = planId;
    row.tabIndex = -1;
    const info = element("tr", "more");
    info.id = planId + "-info";
    info.hidden = true;
    const button = element("button", "expand");
    button.setAttribute("aria-controls", info.id);
    bindEscape(button, info);
    button.type = "button";
    button.innerHTML = iconSvg("chevron");
    const label = planLabel(plan, "");
    if (isProvisional(plan)) {
      label.lastElementChild.append(" ", element("span", "badge-provisional", "Provisional"));
    }
    button.append(label, element("span", "sr", " usage limits, speed and notes"));
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      if (open) expandedPlans.add(plan);
      else expandedPlans.delete(plan);
      setExpanded(info, button, plan, open);
    });
    for (const [key, labelText, format] of fields) {
      const cell = element(key === "name" ? "th" : "td", key);
      cell.dataset.label = labelText;
      if ((key === "tokensPer5Worst" || key === "tokensPer5Best") && plan[key] < 0) {
        cell.setAttribute("aria-describedby", "infinity-note-table");
      }
      if (key === "name") {
        cell.scope = "row";
        cell.append(button);
      } else if (key === "source" && /^https?:\/\//i.test(plan.source)) {
        cell.append(sourceLink(plan));
      } else {
        cell.textContent = (format ? format(plan[key]) : plan[key]) || "—";
      }
      row.append(cell);
    }
    $("rows").append(row, info);
    if (inDetails.has(plan) || expandedPlans.has(plan)) {
      setExpanded(info, button, plan, true);
    }
  }
}

function setPairedHighlight(planId) {
  for (const el of document.querySelectorAll(".is-paired")) el.classList.remove("is-paired");
  if (!planId) return;
  for (const el of document.querySelectorAll(`[data-plan-id="${planId}"]`)) {
    el.classList.add("is-paired");
  }
}

function bindPairedHighlight() {
  for (const container of [$("bars"), $("rows")]) {
    container.addEventListener("pointerover", event => {
      const target = event.target.closest("[data-plan-id]");
      if (target) setPairedHighlight(target.dataset.planId);
    });
    container.addEventListener("pointerout", event => {
      const target = event.target.closest("[data-plan-id]");
      if (target && !target.contains(event.relatedTarget)) setPairedHighlight(null);
    });
    container.addEventListener("focusin", event => {
      const target = event.target.closest("[data-plan-id]");
      if (target) setPairedHighlight(target.dataset.planId);
    });
    container.addEventListener("focusout", event => {
      const target = event.target.closest("[data-plan-id]");
      if (target && !target.contains(event.relatedTarget)) setPairedHighlight(null);
    });
  }
}

function openMethodology(focusSummary = true) {
  $("methodology").open = true;
  $("methodology").scrollIntoView({ block: "start" });
  if (focusSummary) $("methodology-summary").focus();
}

function handleHash(hash) {
  const target = (hash || "").replace(/^#/, "");
  if (!target) return;
  if (target === "providers") {
    $("providers").open = true;
    $("providers").scrollIntoView({ block: "start" });
    $("providers-summary").focus();
    return;
  }
  if (target === "methodology") {
    openMethodology(true);
    return;
  }
  if (target === "plans") {
    setPlansOpen(true);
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
        providersOpen: $("providers").open,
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
    $("providers").open = true;
    if (state.openProvider) openProviderGroup(state.openProvider);
  }
  setPlansOpen(Boolean(state.plansOpen || $("search").value.trim()));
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
        $("providers").open = false;
        $("providers-summary").focus();
      }
    });
    initChartControls();
    initTracking();
    $("ranking").addEventListener("change", () => drawChart(true));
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
    bindUnitControls(() => {
      drawChart();
      drawTable();
    });
    $("download").disabled = false;
    $("download").addEventListener("click", () => downloadCSV(originalPlans));
    $("rankings").hidden = $("plans").hidden = false;

    const restored = restoreHomeState();
    if (!restored && location.hash) handleHash(location.hash);

    window.addEventListener("hashchange", () => handleHash(location.hash));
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
  }
}

init();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("offline.js").catch(() => {
    // Storage policies can disable offline reloads. The open page still works.
  });
}
