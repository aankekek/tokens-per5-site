"use strict";

(() => {
  // Provider-prefixed fallbacks for shared.js contract (used only if shared.js is absent).
  const pv$ = id => (typeof $ === "function" ? $(id) : document.getElementById(id));
  const pvDateFormat = typeof dateFormat !== "undefined"
    ? dateFormat
    : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const pvDate = iso => {
    if (typeof date === "function") return date(iso);
    if (typeof iso !== "string" || !iso.trim()) return "Not stated";
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? "Not stated" : pvDateFormat.format(parsed);
  };
  const pvPrice = n => (typeof price === "function"
    ? price(n)
    : typeof n === "number" && Number.isFinite(n)
      ? "$" + n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })
      : "Not stated");
  const pvCollator = typeof collator !== "undefined"
    ? collator
    : new Intl.Collator("en", { numeric: true, sensitivity: "base" });

  const pvBrands = typeof brands !== "undefined" ? brands : new Map([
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

  let pvLocalMultiplier = 1;
  function pvGetMultiplier() {
    return typeof multiplier === "number" ? multiplier : pvLocalMultiplier;
  }
  function pvTokens(n) {
    if (typeof tokens === "function") return tokens(n);
    const [divisor, suffix] = n >= 1e9 ? [1e9, "B"] : n >= 1e6 ? [1e6, "M"] : n >= 1e3 ? [1e3, "K"] : [1, ""];
    return Number((n / divisor).toFixed(suffix === "B" ? 3 : 2)) + suffix;
  }
  const pvInfinityNoteText = typeof infinityNoteText === "string"
    ? infinityNoteText
    : "*No published token cap. API rate limits and paid agent slots apply (extra slots may queue). One Lite user reported much slower responses during heavy use — see User report. Actual tokens per $5 are unknown.";
  function pvTokenEstimate(n) {
    if (typeof tokenEstimate === "function") return tokenEstimate(n);
    return n === 0 ? "N/A" : n < 0 ? "∞*" : pvTokens(n * pvGetMultiplier());
  }
  function pvElement(tag, className = "", text = "") {
    if (typeof element === "function") return element(tag, className, text);
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function pvPlanFragment(plan) {
    if (typeof planFragment === "function") return planFragment(plan);
    let shortName = plan.name;
    if (shortName.toLowerCase().startsWith(plan.provider.toLowerCase())) {
      shortName = shortName.slice(plan.provider.length).trim();
    }
    return shortName
      .toLowerCase()
      .replace(/\$(\d+)/g, "$1")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "plan";
  }

  let pvAllPlans = [];
  // Fallback mirrors csvColumns in shared.js (used only if shared.js is absent).
  const pvCsvColumns = [
    "name", "provider", "pricePerMonth", "tokensPer5Worst", "tokensPer5Best",
    "weeklyCap", "rateLimit", "concurrentLimit",
    "tpsOfficial", "tpsLive", "tpsReported", "models",
    "yearlyDiscount", "source", "lastChecked", "notes"
  ];
  function pvCsvCell(plan, key) {
    const value = plan?.[key];
    if (value === undefined || value === null) return "";
    if (key.startsWith("tokensPer5") && value < 0) return "Unlimited";
    if (Array.isArray(value)) return value.filter(v => ["string", "number", "boolean"].includes(typeof v)).join(",");
    if (typeof value === "object") return "";
    return value;
  }
  function pvDownloadCSV() {
    if (typeof downloadCSV === "function") {
      downloadCSV();
      return;
    }
    if (!pvAllPlans.length) return;
    const keys = pvCsvColumns;
    const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
    const lines = [keys, ...pvAllPlans.map(plan => keys.map(key => pvCsvCell(plan, key)))];
    const file = new Blob([lines.map(line => line.map(quote).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8"
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "tokens-per-5.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function pvApplyUnitFallback(amount, redraw) {
    pvLocalMultiplier = amount / 5;
    const title = "Tokens per " + pvPrice(amount);
    const brandTitle = pv$("brand-title");
    if (brandTitle) brandTitle.textContent = title;
    for (const label of document.querySelectorAll(".unit-price")) label.textContent = pvPrice(amount);
    const notesUnit = pv$("notes-unit");
    if (notesUnit) notesUnit.hidden = pvLocalMultiplier === 1;
    if (typeof redraw === "function") redraw();
  }

  function pvBindUnitControls(redraw) {
    if (typeof bindUnitControls === "function") {
      bindUnitControls(redraw);
      return;
    }
    let initial = 5;
    try {
      const saved = Number(sessionStorage.getItem("tokens-unit"));
      if (saved === 5 || saved === 10) initial = saved;
    } catch (_) {}
    const radios = document.querySelectorAll('input[name="unit"]');
    for (const radio of radios) {
      radio.checked = Number(radio.value) === initial;
      radio.addEventListener("change", () => {
        const val = Number(radio.value);
        try { sessionStorage.setItem("tokens-unit", String(val)); } catch (_) {}
        pvApplyUnitFallback(val, redraw);
      });
    }
    pvApplyUnitFallback(initial, redraw);
  }

  // Factual provider-wide intros supported by data.json notes.
  const PROVIDER_INTROS = {
    "100millionseek": "Headline prices require crypto (USDC or USDT); card and PayPal cost more. Unused daily tokens expire at 00:00 UTC.",
    "BujuanTools": "Monthly plans meter 31-day credit allowances (no rollover) at flat 24/7 rates ($0.14 input / $0.56 output / $0.003 cached input per 1M), with gateway-only zero prompt logging and an unnamed upstream DeepSeek provider. A separate limited 20-seat one-time Launch Pass 5× ($5 for $25 of 30-day credit, $3.75 per 5-hour rolling cap, ~2.21B tokens/$5 at 97% cache hit rate) is excluded from the recurring subscription chart.",
    "Command Code": "Zero data retention (ZDR) is opt-in, and whether DeepSeek 1214 is included or costs extra is not stated.",
    "DeepRelay": "DeepRelay splits monthly and weekly allowances into separate input and output buckets, and cached input tokens count in full.",
    "Experiential": "DeepSeek is included inside a 700-credit daily allowance that resets at 00:00 UTC with no rollover.",
    "Fireworks Nexus": "Monthly usage is dollar-metered across all Auto-routed open models, with an unpublished 5-hour session limit.",
    "Mistral Vibe": "Only Pro has a comparable estimate, based on an assumed $300 Vibe pool that requires Mistral's own CLI/harness. Free, Team and Max publish no numeric allowance.",
    "NanoGPT": "NanoGPT Pro counts cached input tokens in full against its weekly limit. Output tokens do not count.",
    "Ollama": "Ollama Pro gives $60 in monthly usage credits that halve at weekday peak rates (12:00–18:00 UTC).",
    "OpenCode": "OpenCode Go plans meter API-value credits with a 2× weekday peak multiplier and require a coding-agent session header.",
    "OpenDesign": "All seven tiers are ranked on the peak chart rate. The $200, $300 and $400 Ultra names refer to annual-equivalent monthly prices; regular monthly prices are $500, $750 and $1,000.",
    "OpenKodo": "OpenKodo meters a vendor-list-price budget (allowance) with fixed 5-hour and 7-day limits from the start of each billing period.",
    "Ozore": "Ozore Basic's estimate is disputed because Ozore does not publish a cached input rate.",
    "RouterPlus": "RouterPlus debits all usage at DeepSeek peak rates 24/7, with 20% of a new pass usable in the first 24 hours.",
    "Synthetic": "Synthetic Go's estimate was revised down from the original chart to match its $2.10 weekly credit quota (allowance).",
    "Token Harbor": "Token Harbor releases its 4-week allowance in four 7-day windows at a temporary 2× promotional rate for DeepSeek 1214.",
    "Vercel": "Vercel Token Pass bills per team at flat DeepSeek off-peak list rates, with zero data retention (ZDR) included.",
    "UnoRouter": "Subscription credit is delivered weekly and expires weekly with no carryover (no rollover); seller prices fluctuate, so tokens per $5 can change. Best-price seller (UnoRouter official, 2026-12-31): a7-supplier-id-2203-7483 at $0.008/M input / $0.03/M output / $0.0005/M cached, cache hit 4.88%. Best-cache-hit seller: a7-supplier-id-2419-7673 at $0.01/M input / $0.04/M output / $0.0008/M cached, cache hit 92.20%. Chart shows UnoRouter at worst case only (today's best cache hit seller rates, 48.07% cache hit), not the Dec 31 best case above. Seller groups change daily, Dec 31 sellers above were gone Jan 1, and prices spanned $0.008–$0.09/M input across Dec 31–Jan 1 checks. Auto routing seller by default. Pinning Seller group still auto-routes within group pin, subscription unverified. Check live Group Pricing before pinning.",
    "Openscale": "Openscale Unlimited has no published token cap; its paid tiers differ in concurrent agents, and API rate limits apply.",
    "xKiro": "Paid plans include DeepSeek V4.1 Flash 1214; usage limits reset every 5 hours, 7 days and month.",
    "OMP Pass": "One shared usage pool across four models; headline rates require 3 months prepaid.",
    "OakLM": "Three 30-day plans (Forest $19, Canopy $49, Summit $99) add a 15% usage budget ($21.85/$56.35/$113.85) spent at OakLM's flat 24/7 rates, expiring at term end with no rollover and no 5-hour or weekly window. Prepaid credit from $5 never expires and is not a subscription (not charted). OakLM stores no prompts/responses, but upstream providers/resellers may retain content (no ZDR); Canopy/Summit Promo spare-capacity gift is outside the plan budget and excluded."
  };


  const PROVISIONAL_PLANS = new Set([
    "OpenDesign Go Ultra ($200)",
    "OpenDesign Go Ultra ($300)"
  ]);

  const DISPUTED_PLANS = new Set([
    "Ozore Basic"
  ]);

  const NA_REASONS = {
    "Mistral Vibe Free": "No numeric token or dollar allowance published for DeepSeek 1214.",
    "Mistral Vibe Team": "No numeric allowance published; DeepSeek 1214 is not listed for Vibe.",
    "Mistral Vibe Max": "Docs say 5× Pro with no verified dollar base or listed DeepSeek 1214 allowance.",
    "xKiro Free": "Free plan excludes DeepSeek V4.1 Flash 1214 (Premium)."
  };


  function resolveSlugFromPath() {
    const segments = location.pathname.split("/").filter(Boolean);
    if (!segments.length) return "";
    let last = segments[segments.length - 1];
    if (last.toLowerCase() === "index.html" && segments.length >= 2) {
      last = segments[segments.length - 2];
    }
    return last.replace(/\.html$/i, "").toLowerCase();
  }

  function lookupProviderBySlug(slug) {
    for (const [providerName, [brandSlug, color]] of pvBrands.entries()) {
      if (brandSlug.toLowerCase() === slug) {
        return { providerName, slug: brandSlug, color };
      }
    }
    return null;
  }

  function buildProviderTile(providerName, slug, color) {
    const tile = pvElement("span", "provider-tile");
    tile.setAttribute("aria-hidden", "true");
    tile.style.setProperty("--provider", color);
    function fallback() {
      tile.classList.add("initials");
      tile.replaceChildren(providerName.split(/\s+/).map(w => w[0]).join("").slice(0, 2));
    }
    const img = pvElement("img");
    img.alt = "";
    img.width = 38;
    img.height = 38;
    img.addEventListener("error", fallback, { once: true });
    img.src = "../logos/" + slug + ".png";
    tile.append(img);
    return tile;
  }

  function renderError(title, message, showRetry) {
    const root = pv$("provider-root");
    const status = pv$("provider-status");
    if (status) status.textContent = title;
    if (!root) return;
    const box = pvElement("section", "panel provider-error");
    box.setAttribute("role", "alert");
    box.append(pvElement("h2", "", title), pvElement("p", "", message));
    const actions = pvElement("div", "provider-error-actions");
    if (showRetry) {
      const retry = pvElement("button", "control", "Try again");
      retry.type = "button";
      retry.addEventListener("click", () => location.reload());
      actions.append(retry);
    }
    const home = pvElement("a", "control", "Back to home");
    home.href = "../";
    const rankings = pvElement("a", "control", "Back to rankings");
    rankings.href = "../#rankings";
    actions.append(home, rankings);
    box.append(actions);
    root.replaceChildren(box);
  }

  async function init() {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--bt-pace", "0.001");
    try {
      await runInit();
    } finally {
      void document.body.offsetHeight;
      rootStyle.removeProperty("--bt-pace");
    }
  }

  async function runInit() {
    await motionReady;
    let unitInitialized = false;
    const slug = resolveSlugFromPath();
    const match = lookupProviderBySlug(slug);
    if (!match) {
      renderError(
        "Unknown provider",
        "No provider matches this address. Check the URL or return to the full rankings.",
        false
      );
      return;
    }

    const { providerName, color } = match;
    document.documentElement.style.setProperty("--provider", color);

    let allPlans;
    try {
      const response = await fetch("../data.json", { cache: "no-store" });
      if (!response.ok) throw new Error(response.statusText || "Fetch failed");
      allPlans = await response.json();
      if (!Array.isArray(allPlans) || !allPlans.length) throw new Error("No plans");
    } catch (err) {
      console.error(err);
      const msg = location.protocol === "file:"
        ? "Open the site through a local static server so the browser can load data.json."
        : "We couldn't load these plans.";
      renderError("Plans unavailable", msg, true);
      return;
    }

    pvAllPlans = allPlans;
    if (typeof plans !== "undefined") {
      // Populate shared.js global plans array so downloadCSV() exports all plans.
      plans = allPlans;
    }

    const downloadBtn = pv$("download");
    if (downloadBtn) {
      downloadBtn.disabled = false;
      downloadBtn.addEventListener("click", pvDownloadCSV);
    }

    const providerPlans = allPlans
      .filter(p => p.provider === providerName)
      .sort((a, b) => (a.pricePerMonth - b.pricePerMonth) || pvCollator.compare(a.name, b.name));

    if (!providerPlans.length) {
      renderError(
        "No plans found",
        "No plans are currently listed for " + providerName + ".",
        false
      );
      return;
    }

    const latestCheck = providerPlans.map(p => p.lastChecked).sort().pop();

    // Update hero header
    const heroSlot = pv$("provider-hero-content");
    if (heroSlot) {
      const top = pvElement("div", "provider-top");
      const idBlock = pvElement("div", "provider-id");
      const tile = buildProviderTile(providerName, match.slug, color);
      const titles = pvElement("div", "provider-titles");
      titles.append(pvElement("h1", "", providerName + " plans"));

      const modelLine = pvElement("div", "provider-model");
      modelLine.append(
        document.createTextNode("DeepSeek V4.1 Flash "),
        pvElement("span", "ver", "1214")
      );
      titles.append(modelLine);

      const meta = pvElement("div", "provider-meta");
      meta.append(
        pvElement("span", "", providerPlans.length === 1 ? "1 plan" : providerPlans.length + " plans"),
        pvElement("span", "", "Checked " + pvDate(latestCheck))
      );
      titles.append(meta);

      const introText = PROVIDER_INTROS[providerName];
      if (introText) {
        const intro = pvElement("p", "provider-intro", introText);
        if (providerName === "UnoRouter") {
          const modelLink = pvElement("a", "", "UnoRouter 1214 model page");
          modelLink.href = "https://unorouter.com/en/models/deepseek/deepseek-v4.1-flash-1214";
          modelLink.target = "_blank";
          modelLink.rel = "noopener";
          const apiLink = pvElement("a", "", "official catalog API (exact seller rates)");
          apiLink.href = "https://api.unorouter.com/api/pricing/catalog/model?model=deepseek-v4.1-flash-1214";
          apiLink.target = "_blank";
          apiLink.rel = "noopener";
          intro.append(
            document.createTextNode(" Official: "),
            modelLink,
            document.createTextNode(" · "),
            apiLink,
            document.createTextNode(". Live prices move, so those links show current rates, not the 2026-12-31 snapshot above.")
          );
        }
        titles.append(intro);
      }

      idBlock.append(tile, titles);

      const actions = pvElement("div", "provider-actions");
      const backTop = pvElement("a", "back-link", "Back to rankings");
      backTop.href = "../#rankings";
      actions.append(backTop);
      top.append(idBlock, actions);
      heroSlot.replaceChildren(top);
    }

    // Build main panel
    const root = pv$("provider-root");
    const panel = pvElement("section", "panel provider-panel");
    panel.id = "provider-plans";
    panel.setAttribute("aria-labelledby", "chart-heading");

    const toolbar = pvElement("div", "provider-toolbar");
    const tbLeft = pvElement("div", "provider-toolbar-left");
    const heading = pvElement("h2", "", "Tokens per $5");
    heading.id = "chart-heading";
    const orderLabel = pvElement("span", "sort-order-label", "Monthly price, low to high");
    orderLabel.setAttribute("data-unit-glide", "");
    tbLeft.append(heading, orderLabel);

    const tbRight = pvElement("div", "provider-toolbar-right");
    const units = pvElement("div", "units");
    units.setAttribute("role", "group");
    units.setAttribute("aria-label", "Compare token allowances");
    units.setAttribute("data-bt", "marker");
    units.setAttribute("data-unit-glide", "");
    units.innerHTML =
      '<label><input type="radio" name="unit" value="5" checked><span>$5</span></label>' +
      '<label><input type="radio" name="unit" value="10"><span>$10</span></label>';
    tbRight.append(units);
    toolbar.append(tbLeft, tbRight);
    panel.append(toolbar);

    const notesUnitBanner = pvElement("p", "notes-unit-banner", "Estimates in the notes are per $5.");
    notesUnitBanner.id = "notes-unit";
    notesUnitBanner.hidden = true;
    panel.append(notesUnitBanner);
    const mixNote = pvElement("p", "notes-unit-banner");
    mixNote.hidden = true;
    panel.append(mixNote);

    // Jump chips when >= 4 tiers
    if (providerPlans.length >= 4) {
      const chipsNav = pvElement("nav", "tier-chips");
      chipsNav.setAttribute("aria-label", "Jump to a tier");
      for (const plan of providerPlans) {
        const frag = pvPlanFragment(plan);
        let shortLabel = plan.name;
        if (shortLabel.toLowerCase().startsWith(providerName.toLowerCase())) {
          shortLabel = shortLabel.slice(providerName.length).trim();
        }
        const chip = pvElement("a", "tier-chip");
        chip.href = "#" + frag;
        chip.append(
          document.createTextNode(shortLabel),
          pvElement("span", "chip-price", pvPrice(plan.pricePerMonth))
        );
        chipsNav.append(chip);
      }
      panel.append(chipsNav);
    }

    // Track open tiers (max 2 open at a time)
    const openQueue = [];
    const tierControls = new Map();

    function setTierOpen(frag, shouldOpen, animate = true) {
      const ctrl = tierControls.get(frag);
      if (!ctrl) return;
      const isOpen = ctrl.toggle.getAttribute("aria-expanded") === "true";
      if (shouldOpen === isOpen) return;
      if (shouldOpen) {
        if (openQueue.length >= 2) {
          const oldest = openQueue.shift();
          if (oldest && oldest !== frag) {
            const oldCtrl = tierControls.get(oldest);
            if (oldCtrl) {
              oldCtrl.toggle.setAttribute("aria-expanded", "false");
              if (animate && window.BT) window.BT.show(oldCtrl.details, false);
              else oldCtrl.details.hidden = true;
            }
          }
        }
        openQueue.push(frag);
      } else {
        const idx = openQueue.indexOf(frag);
        if (idx !== -1) openQueue.splice(idx, 1);
      }
      ctrl.toggle.setAttribute("aria-expanded", String(shouldOpen));
      if (animate && window.BT) window.BT.show(ctrl.details, shouldOpen);
      else ctrl.details.hidden = !shouldOpen;
    }

    const list = pvElement("ol", "tier-list");
    const estimateUpdaters = [];
    const chevron = typeof iconSvg === "function"
      ? iconSvg("chevron")
      : '<svg class="icon" aria-hidden="true"><use href="../icons.svg#chevron"/></svg>';

    for (const plan of providerPlans) {
      const frag = pvPlanFragment(plan);
      const li = pvElement("li");
      const article = pvElement("article", "tier");
      article.id = frag;

      // Head: name + badges + price
      const head = pvElement("div", "tier-head");
      const nameGroup = pvElement("div", "tier-name-group");
      const h3 = pvElement("h3", "tier-heading", plan.name);
      h3.tabIndex = -1;
      nameGroup.append(h3);

      if (PROVISIONAL_PLANS.has(plan.name)) {
        nameGroup.append(pvElement("span", "badge badge-provisional", "Provisional"));
      }
      if (DISPUTED_PLANS.has(plan.name)) {
        nameGroup.append(pvElement("span", "badge badge-disputed", "Disputed"));
      }

      const priceEl = pvElement("div", "tier-price", pvPrice(plan.pricePerMonth));
      if (plan.name === "Mistral Vibe Team") {
        priceEl.append(pvElement("span", "price-sub", "/user/mo (min 2 seats)"));
      } else {
        priceEl.append(pvElement("span", "price-sub", "/mo"));
      }
      head.append(nameGroup, priceEl, pvElement("div", "tier-checked", "Checked " + pvDate(plan.lastChecked)));
      article.append(head);

      // Estimates
      const estRow = pvElement("div", "tier-estimates");
      const isNA = plan.tokensPer5Worst === 0 && plan.tokensPer5Best === 0;

      const worstPair = pvElement("div", "estimate-pair");
      worstPair.append(pvElement("span", "estimate-label", "Worst case"));
      let worstVal = pvElement("span", "estimate-value " + (isNA ? "is-na" : "is-worst"), pvTokenEstimate(plan.tokensPer5Worst));
      worstPair.append(worstVal);

      const bestPair = pvElement("div", "estimate-pair");
      bestPair.append(pvElement("span", "estimate-label", "Best case"));
      let bestVal = pvElement("span", "estimate-value " + (isNA ? "is-na" : ""), pvTokenEstimate(plan.tokensPer5Best));
      bestPair.append(bestVal);

      estRow.append(worstPair, bestPair);

      if (plan.tokensPer5Best < 0) {
        const noteId = frag + "-infinity-note";
        const note = pvElement("p", "infinity-note estimate-note", pvInfinityNoteText);
        note.id = noteId;
        worstVal.setAttribute("aria-describedby", noteId);
        bestVal.setAttribute("aria-describedby", noteId);
        estRow.append(note);
      } else if (isNA && NA_REASONS[plan.name]) {
        estRow.append(pvElement("span", "estimate-note", NA_REASONS[plan.name]));
      } else if (plan.name === "Mistral Vibe Pro") {
        estRow.append(pvElement("span", "estimate-note", "Assumes $300 Vibe pool for DeepSeek 1017; requires Mistral's own Vibe CLI/harness."));
      }

      estimateUpdaters.push(mix => {
        const estimate = mix ? estimatesAtMix(plan, mix) : plan;
        const worstText = pvTokenEstimate(estimate.tokensPer5Worst);
        const bestText = pvTokenEstimate(estimate.tokensPer5Best);
        if (window.__unitAnimate && window.BT?.swap) {
          window.BT.swap(worstVal, worstText);
          window.BT.swap(bestVal, bestText);
        } else {
          // A fresh span keeps swap()'s memory in sync after a direct write.
          for (const [slot, text] of [["worst", worstText], ["best", bestText]]) {
            const current = slot === "worst" ? worstVal : bestVal;
            if (current.textContent === text) continue;
            const fresh = current.cloneNode(false);
            fresh.textContent = text;
            current.replaceWith(fresh);
            if (slot === "worst") worstVal = fresh;
            else bestVal = fresh;
          }
        }
      });
      article.append(estRow);

      const tierActions = pvElement("div", "tier-actions");
      const detailsId = frag + "-details";
      const limitsBtn = pvElement("button", "limits-toggle");
      limitsBtn.type = "button";
      limitsBtn.setAttribute("aria-expanded", "false");
      limitsBtn.setAttribute("aria-controls", detailsId);
      limitsBtn.innerHTML = chevron + "<span>Full plan details</span>";

      tierActions.append(limitsBtn, sourceLink(plan, true));
      article.append(tierActions);

      // Only collapse the facts. The catch stays in the same place in both states.
      const panelContent = planDetails(plan, { showSource: false });
      panelContent.classList.add("tier-details");
      const details = panelContent.querySelector(".official-facts") || panelContent.querySelector(".plan-facts");
      details.id = detailsId;
      details.hidden = true;
      bindEscape(limitsBtn, panelContent);
      article.append(panelContent);

      tierControls.set(frag, { toggle: limitsBtn, details, heading: h3, article });
      limitsBtn.addEventListener("click", () => {
        const willOpen = limitsBtn.getAttribute("aria-expanded") !== "true";
        setTierOpen(frag, willOpen, true);
      });

      li.append(article);
      list.append(li);
    }

    panel.append(list);

    // Bottom navigation after plans
    const footNav = pvElement("div", "provider-foot-nav");
    const backBottom = pvElement("a", "back-link back-link-light", "Back to rankings");
    backBottom.href = "../#rankings";
    footNav.append(backBottom);
    panel.append(footNav);

    root.replaceChildren(panel);

    // Open single-tier providers by default
    if (providerPlans.length === 1) {
      setTierOpen(pvPlanFragment(providerPlans[0]), true, false);
    }

    // Unit redraw callback
    function redrawForUnit() {
      const amount = 5 * pvGetMultiplier();
      document.title = providerName + " plans · DeepSeek V4.1 Flash 1214 · Tokens per " + pvPrice(amount);
      heading.textContent = "Tokens per " + pvPrice(amount);
      const isPer10 = pvGetMultiplier() !== 1;
      const mix = typeof readStoredMix === "function" ? readStoredMix() : null;
      const showMixNote = Boolean(mix) && mixRates.has(providerName) && !mix.every((n, i) => n === defaultMix[i]);
      if (unitInitialized && window.BT) {
        window.BT.show(notesUnitBanner, isPer10);
        window.BT.show(mixNote, showMixNote);
      } else {
        notesUnitBanner.hidden = !isPer10;
        mixNote.hidden = !showMixNote;
      }
      if (showMixNote) {
        mixNote.textContent = `Estimates assume ${mix[0]}% cached input, ${mix[1]}% fresh input and ${mix[2]}% output.`
          + (providerName === "UnoRouter"
            ? " UnoRouter is shown at its worst case only (today's best cache hit seller rates, cached input capped at 48.07%), because seller groups change daily."
            : "");
      }
      for (const fn of estimateUpdaters) fn(mix);
    }

    pvBindUnitControls(redrawForUnit);
    unitInitialized = true;

    // Recheck sessionStorage on browser Back (bfcache / pageshow)
    window.addEventListener("pageshow", () => {
      try {
        const saved = Number(sessionStorage.getItem("tokens-unit"));
        const targetAmount = saved === 10 ? 10 : 5;
        if (targetAmount !== 5 * pvGetMultiplier()) {
          const radio = document.querySelector('input[name="unit"][value="' + targetAmount + '"]');
          if (radio) radio.checked = true;
          if (typeof applyUnit === "function") applyUnit(targetAmount);
          else pvApplyUnitFallback(targetAmount, redrawForUnit);
        }
      } catch (_) {}
    });

    // Hash handling on load and hashchange
    function openHashTarget(animate = true) {
      const target = location.hash.slice(1);
      if (!target) return;
      const ctrl = tierControls.get(target);
      if (!ctrl) return;
      setTierOpen(target, true, animate);
      ctrl.article.scrollIntoView();
      ctrl.heading.focus({ preventScroll: true });
    }

    openHashTarget(false);
    window.addEventListener("hashchange", () => openHashTarget(true));
  }

  init();
})();
