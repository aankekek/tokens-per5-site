"use strict";

// Store one manual snapshot per plan, most recently edited first. Plan names
// survive sorting and data reordering. Estimates always use the current tab's mix.
function initTracking() {
  const key = "tokens-usage-v1";
  const dialog = $("usage");
  const picker = $("usage-plan");
  const amount = $("used");
  const elapsed = $("elapsed");
  const cycle = $("cycle");
  const clear = $("usage-clear");
  const available = new Map(sorted(plans, "name", false).map(plan => [plan.name, plan]));
  let entries = [];
  let temporary = false;
  let savedForPlan = false;
  let shownError = "";

  function show(el, on) {
    if (dialog.open && window.BT) window.BT.show(el, on);
    else el.hidden = !on;
  }

  function writeValue(id, text, animate) {
    const el = $(id);
    if (!el || el.textContent === text) return;
    if (animate && dialog.open && window.BT?.swap) {
      window.BT.swap(el, text);
      return;
    }
    // A fresh node on a direct write keeps swap()'s memory in sync with what is shown.
    const fresh = el.cloneNode(false);
    fresh.textContent = text;
    el.replaceWith(fresh);
  }

  function read() {
    if (temporary) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      entries = Array.isArray(saved) ? saved.filter(entry => available.has(entry?.plan)
        && Number.isSafeInteger(entry.used) && entry.used >= 0
        && Number.isInteger(entry.cycle) && entry.cycle >= 28 && entry.cycle <= 31
        && Number.isInteger(entry.elapsed) && entry.elapsed >= 1 && entry.elapsed <= entry.cycle) : [];
    } catch {
      entries = [];
    }
  }

  function write() {
    try {
      if (entries.length) localStorage.setItem(key, JSON.stringify(entries));
      else localStorage.removeItem(key);
      temporary = false;
    } catch {
      temporary = true;
    }
  }

  function updateStorageNote() {
    savedForPlan = entries.some(entry => entry.plan === picker.value);
    show(clear, savedForPlan);
    $("usage-storage").textContent = temporary
      ? "Storage blocked. Changes last until you leave."
      : savedForPlan ? "Saved in this browser only." : "Saves in this browser only.";
  }

  function parseAmount(text) {
    const match = text.trim().match(/^((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)\s*([kmb]?)$/i);
    if (!match) return NaN;
    const exponent = { K: 3, M: 6, B: 9 }[match[2].toUpperCase()] || 0;
    return Number(match[1].replaceAll(",", "") + "e" + exponent);
  }

  function render(plan, used, days, length) {
    const daily = used / days;
    const projected = daily * length;
    const finite = plan.tokensPer5Worst > 0 && Number.isFinite(plan.pricePerMonth) && plan.pricePerMonth > 0;
    const report = $("usage-report");
    const animate = dialog.open && !report.hidden;
    // These are already mix-adjusted by initTokenMix. Never apply the chart unit.
    const capacity = finite ? plan.tokensPer5Worst * (plan.pricePerMonth / 5) : 0;
    const over = finite && projected > capacity;
    const projectionText = days === length ? "This cycle is complete."
      : over ? (used > capacity
        ? `You’re ${tokens(used - capacity)} tokens over the monthly estimate.`
        : `At this pace, you’ll reach the estimate on day ${Math.ceil(capacity / daily)} of ${length}.`)
      : `At this pace, you’ll use ${tokens(projected)} tokens in ${length} days.`;
    report.classList.toggle("over", over);
    writeValue("daily", tokens(daily), animate);
    show($("usage-track"), finite);
    writeValue("balance-label", finite ? "Tokens left" : "Tokens used", animate);
    writeValue("balance", finite ? tokens(Math.max(0, capacity - used)) : tokens(used), animate);
    // A sentence that wraps keeps its direct text; swapping would force one line.
    $("projection").textContent = projectionText;
    if (!finite) {
      writeValue("usage-share", plan.tokensPer5Worst < 0 ? "∞* Unlimited" : "No estimate", animate);
      writeValue("usage-limit", "", animate);
      return;
    }
    const share = used / capacity;
    const percentage = share * 100;
    const percent = percentage > 0 && percentage < 0.1 ? "<0.1" : Number(percentage.toFixed(1));
    writeValue("usage-share", percent + "% used", animate);
    writeValue("usage-limit", "of " + tokens(capacity) + " tokens", animate);
    $("usage-fill").style.transform = `scaleX(${Math.min(1, share)})`;
  }

  function update(save) {
    const plan = available.get(picker.value);
    const used = parseAmount(amount.value);
    const days = elapsed.valueAsNumber;
    const length = Number(cycle.value);
    elapsed.max = length;
    const badAmount = amount.value !== "" && !Number.isSafeInteger(used);
    const badDays = elapsed.validity.badInput || (elapsed.value !== "" && !elapsed.validity.valid);
    amount.setAttribute("aria-invalid", String(badAmount));
    elapsed.setAttribute("aria-invalid", String(badDays));
    const errorText = badAmount ? "Enter a whole token count, like 250000000 or 250M."
      : badDays ? `Enter 1 to ${length} whole days.` : "";
    const error = $("usage-error");
    if (shownError !== errorText) {
      if (errorText) {
        error.textContent = errorText;
        show(error, true);
      } else if (shownError) {
        // Keep the old words while it closes, so the line collapses instead of vanishing.
        show(error, false);
      }
      shownError = errorText;
    }
    const complete = plan && Number.isSafeInteger(used) && Number.isInteger(days) && !badDays;
    if (complete) {
      render(plan, used, days, length);
      if (save) {
        read();
        entries = [{ plan: plan.name, used, elapsed: days, cycle: length },
          ...entries.filter(entry => entry.plan !== plan.name)];
        write();
      }
    }
    const report = $("usage-report");
    show(report, Boolean(complete));
    updateStorageNote();
    if (!temporary && !complete && savedForPlan) $("usage-storage").textContent = "Last valid entry saved.";
  }

  function basis(plan) {
    if (plan.tokensPer5Best < 0) return "Openscale has no token cap. Your tier limits concurrent agents.";
    if (!plan.tokensPer5Best) return "There’s no verified token allowance for this plan. You can still track your daily average.";
    if (!(plan.tokensPer5Worst > 0) || !Number.isFinite(plan.pricePerMonth) || plan.pricePerMonth <= 0) return "There’s no verified token allowance for this plan. You can still track your daily average.";
    if (plan.provider === "NanoGPT") return "Only input counts. The weekly allowance resets even if you have tokens left.";
    if (plan.provider === "DeepRelay") return "This estimate assumes 1% output. Input and output have separate limits.";
    if (plan.provider === "100millionseek") return "All tokens count equally. Unused tokens expire each day.";
    if (plan.provider === "Ozore") return "This estimate is disputed. Ozore doesn’t publish a cached input rate.";
    const mix = `${tokenMix[0]}% cached, ${tokenMix[1]}% fresh, ${tokenMix[2]}% output`;
    const low = tokens(plan.tokensPer5Worst * (plan.pricePerMonth / 5));
    const high = tokens(plan.tokensPer5Best * (plan.pricePerMonth / 5));
    if (plan.provider === "UnoRouter") return `About ${low} tokens at ${mix}, using UnoRouter's worst-case pricing only (today's best cache hit seller rates, 48.07% cache hit), because seller groups change daily. Daily or weekly limits may apply.`;
    return low === high ? `About ${low} tokens at ${mix}. Daily or weekly limits may apply.`
      : `Uses the low end of ${low}–${high} tokens at ${mix}. Daily or weekly limits may apply.`;
  }

  function selectPlan() {
    const plan = available.get(picker.value);
    const saved = entries.find(entry => entry.plan === picker.value);
    const fields = $("usage-fields");
    show(fields, Boolean(plan));
    show($("usage-intro"), !plan);
    const warning = !plan ? "" : isProvisional(plan) ? "This plan’s allowance is provisional."
      : /signups paused|waitlist/i.test(plan.notes || "") ? "New signups are on hold. Existing subscribers can track usage."
      : plan.name === "Mistral Vibe Pro" ? "Assumes a $300 pool for DeepSeek 1017. Access to 1214 is unverified." : "";
    const warningEl = $("plan-warning");
    if (warning) {
      warningEl.textContent = warning;
      show(warningEl, true);
    } else {
      // Keep any closing warning's words until it has collapsed.
      show(warningEl, false);
    }
    const infinityNote = $("usage-infinity-note");
    const isInfinity = Boolean(plan && plan.tokensPer5Best < 0);
    if (infinityNote) show(infinityNote, isInfinity);
    if (isInfinity) $("usage-share").setAttribute("aria-describedby", "usage-infinity-note");
    else $("usage-share").removeAttribute("aria-describedby");
    $("used-label").textContent = plan?.provider === "NanoGPT" ? "Input tokens used this cycle" : "Tokens used this cycle";
    amount.value = saved?.used ?? "";
    elapsed.value = saved?.elapsed ?? "";
    cycle.value = saved?.cycle ?? (plan?.provider === "BujuanTools" ? 31 : plan?.provider === "Token Harbor" ? 28 : 30);
    $("usage-basis").textContent = plan ? basis(plan) : "";
    update(false);
  }

  function loadPlans() {
    picker.replaceChildren(picker.options[0]);
    const names = new Set(entries.map(entry => entry.plan));
    const recent = element("optgroup");
    recent.label = temporary ? "This visit" : "Saved plans";
    const others = element("optgroup");
    others.label = "Other plans";
    for (const name of new Set([...names, ...available.keys()])) {
      const plan = available.get(name);
      const cost = plan.tokensPer5Best < 0 ? "from " + price(plan.pricePerMonth) : price(plan.pricePerMonth);
      const unit = name === "Mistral Vibe Team" ? "/user/mo" : "/mo";
      const group = !names.size ? picker : names.has(name) ? recent : others;
      group.append(new Option(`${name} · ${cost}${unit}`, name));
    }
    if (names.size) picker.append(recent, others);
    picker.value = entries[0]?.plan || "";
    selectPlan();
  }

  picker.addEventListener("change", selectPlan);
  for (const field of [amount, elapsed, cycle]) field.addEventListener("input", () => update(true));
  clear.addEventListener("click", () => {
    read();
    entries = entries.filter(entry => entry.plan !== picker.value);
    write();
    loadPlans();
    picker.focus();
  });
  $("usage-open").disabled = false;
  $("usage-open").addEventListener("click", () => {
    read();
    loadPlans();
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  $("usage-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => $("usage-open").focus({ preventScroll: true }));
  dialog.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const first = $("usage-close");
    const last = savedForPlan ? clear : picker.value ? cycle : picker;
    if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
}
