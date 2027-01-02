# Tokens per $5

The tracker compares 54 subscriptions from 22 providers for DeepSeek V4.1 Flash 1214. The home page starts with the model, the full-use assumption and the most recent check date. Each plan has its own date and source in [data.json](data.json).

## Layout and visual identity

The stacked blue chips identify the tracker in the navigation and browser tab. The home and provider pages use [logos/brand.svg](logos/brand.svg) in the navigation and share the [icons.svg](icons.svg) sprite for controls and links. [404.html](404.html) keeps the brand and icons inline so they work at any URL depth.

A pale blue band separates navigation from the rankings. The [local whale](logos/deepseek-whale-white.png) masks a blue gradient and a fine dot pattern. The hero SVG stays inline so `drawWaves()` in [app.js](app.js) can draw the curves beneath the whale. On phones the model name breaks across two lines so the whale still fits beside it.

The chart and provider tiers use white backgrounds, dark text and tabular figures. Blue identifies controls and links. Amber draws attention to the first catch in each plan. Typography uses system fonts throughout. The page loads its data, scripts and images from the same directory tree. Internal links are relative so the site works at the domain root or under a project path.

## Reading the chart

The sliders start at 97% cached input, 2% fresh input and 1% output. Each percentage refers to all tokens. Set any two shares in one-point steps. The third takes the remainder. If the two would exceed 100%, the last slider you moved takes priority. Reset mix restores the starting values. The current tab remembers the mix in `sessionStorage` for the chart, table and provider pages. The CSV keeps the original per-$5 figures.

For credit plans, [shared.js](shared.js) multiplies each original estimate by the cost of the starting mix divided by the cost of the selected mix. A uniform price multiplier cancels in this ratio. Peak pricing still gives the worst case and off-peak pricing the best case. UnoRouter is shown at worst case only for both cases, scaling from today's best cache hit seller's measured mix (99% input at 48.07% cached, 1% output) at its rates, capped at 48.07% cached input, because seller groups rotate daily and the Dec 31 best-case seller was gone Jan 1 (see `estimatesAtMix`). The chart keeps the original token counts for 100millionseek, DeepRelay and NanoGPT, and the disputed Ozore figure because Ozore publishes no cached rate. Check the rates in `mixRates` when adding a provider or updating the baseline.

Plans start in descending order by worst-case estimate. A solid bar reaches the worst case. Stripes extend it to the best case. Both values appear as text. When the estimates agree, the bar is solid. The desktop scale and legend stay in view while scrolling.

Openscale Unlimited ranks first by token allowance. It has a full bar and two ∞* values. The asterisk means no published token cap: a visible footnote (also the `aria-describedby` target for every ∞* value, never hover-only) reads “*No published token cap. API rate limits and paid agent slots apply (extra slots may queue). One Lite user reported much slower responses during heavy use — see User report. Actual tokens per $5 are unknown.” The wording is attributed, not asserted. The four tiers’ agent counts live in its `concurrentLimit` field. Mistral Vibe Free, Max and Team have no comparable estimate. They show N/A, have no rank and draw no bar.

The $10 option doubles estimates before rounding in the chart, tooltips, table, methodology and provider pages. The scale doubles with the values, so bar widths and sort order stay the same. Prices, limits and original notes keep their published units. The current tab remembers the selection in `sessionStorage`.

Filters opens a row of chips above the chart — `ZDR`, `Flat 24/7`, `≤$10/mo` and `Available now` — narrow only the chart, with AND logic when several are active: every active predicate must match. `ZDR` matches providers claiming zero data retention by default including upstream (`zdrProviders` in [app.js](app.js)); BujuanTools is not in that set because its zero prompt logging claim covers only its gateway, with an unnamed upstream. `Flat 24/7` matches plans whose worst- and best-case estimates agree and are non-zero. `≤$10/mo` matches `0 < pricePerMonth ≤ 10`. `Available now` matches plans with an estimate that are not provisional, are not the paused RouterPlus Pass or Pass Plus, and whose notes do not mention a waitlist or paused signups. While any filter is active a live count reads “Showing X of Y plans” (`role="status"`) beside a Reset button; the empty state offers Clear filters. Reset or Clear filters clears all chips and returns focus to the first chip or to Filters if the chips are hidden. Each chip is a toggle button with `aria-pressed`. The axis rescales to the filtered plans’ highest best-case estimate, falling back to the full set when the filtered set has no finite estimate. Filter state is saved with the rest of the home state on `pagehide` and on navigating away, and restored on return (unknown keys ignored). Filters do not affect the Plan details table or the CSV export, which always include every plan.

## My usage

The header opens a dialog that sits at the bottom of phones. Pick a plan, enter tokens used this cycle (250000000, 250,000,000 and 250M all work) and the number of days elapsed. Choose 28–31 days for the projection. The default is 30 days, 28 for Token Harbor and 31 for BujuanTools. Update the figures by hand when usage changes or a new cycle starts.

[tracking.js](tracking.js) uses the current tab’s mix. It multiplies the chart’s unrounded worst-case tokens per $5 by the monthly price divided by five. If the best case is higher, the explanation gives both bounds. The comparison toggle has no effect here. The daily average is usage divided by days elapsed. Extending that average through the cycle gives the projected total or, if it exceeds the estimate, the day you’d reach it. These figures can’t predict shorter usage limits or expiring credits. The ∞* unlimited plan shows “∞* Unlimited” with the same footnote as the chart, and unverified plans show “No estimate”; both show the daily average and projection without a percentage or remaining balance.

The localStorage key `tokens-usage-v1` holds an array of `{plan, used, elapsed, cycle}` records, one per plan name, most recent first. Valid entries save automatically. Clear plan removes the selected entry and deletes the key when the last entry goes. If storage is blocked, the dialog keeps changes in memory while the page stays open. No usage data goes into the URL, CSV, page history or network requests.

On HTTPS or localhost, [offline.js](offline.js) caches the public home page, scripts, styles, icons and plan data after the first online visit, under a versioned cache name (`tokens-home-v3-…`) whose activate step deletes superseded caches. It tries the network first and falls back to those files on a connection failure. The check date still refers to the data on screen. Provider pages and external sites need a connection.

## Motion

The shared movement kit lives in [buttery.css](buttery.css) and [buttery.js](buttery.js), loaded on every page before the project styles. It is the Buttery kit (`--look none`), so the project keeps its own colours, type and shapes. `--bt-pace` in [buttery.css](buttery.css) scales every movement (`0.8` brisker, `1.2` calmer). `shared.js` imports the kit once and starts it; disclosures, the chart details, filter and mix panels, directory groups, provider tier facts, the table, the usage dialog and the mobile menu move in both directions. Reduced motion makes every change instant.

## Provider colors and logos

The provider map in [shared.js](shared.js) pairs each provider with its logo slug and researched `chartColorHex`. RouterPlus uses a darker blue to separate it from Ozore. Mistral Vibe uses the deep red stop from Mistral’s gradient to distinguish it from OpenKodo’s orange. OpenCode and Ollama use different grays to separate them from Vercel. Token Harbor, DeepRelay and OpenDesign use darker versions for contrast on white. BujuanTools uses warm ink `#2A2724` — its homepage signage colour (the same ink as its tile’s wordmark) — warm-toned enough to stay distinct from Vercel’s black. Each bar has a one-pixel inner edge made by mixing the provider color with 24% black.

The chart and table show 24–30px icons beside each plan. Fifteen come from the supplied 512px PNGs. The [Mistral tile](logos/mistralvibe.png) uses the pixel emblem from its wordmark. UnoRouter, Openscale, xKiro and OMP Pass use their official icons rasterized to 512px. BujuanTools uses its whole on-site signage as the tile ([logos/bujuantools.png](logos/bujuantools.png): the `BujuanTools` wordmark in Libre Baskerville italic — the face of its header wordmark — in `#2A2724` on its warm paper `#F9F7F4`, the homepage header colours, 512×512 with rounded corners matching the other tiles) because `bujuantools.com/logo.svg` is a leftover placeholder “S” and the site’s only signage is the text wordmark. Logos have empty alt text because the names appear alongside them. If an icon fails to load, the provider’s initials take its place.

## Opening a plan

The Details button opens the plan under its chart row. The plan name and bar link to the corresponding tier, such as `opendesign/#go-plus`. Open chart panels survive a change of unit or sort order. Hovering or focusing a chart row highlights the matching table row and vice versa.

The chart, search table and provider tiers use the same detail renderer (`planDetails` in [shared.js](shared.js)). Order is: the short Catch (the notes split into points, first highlighted; always visible where the facts collapse), then the collapsible official facts — Usage limits, Rate & concurrency, Speed, Monthly price, Yearly discount, Host location — then any User report inside that collapsible, below the facts. Context limits and data retention terms appear where the provider notes state them. Speed has separate Official, Live and Reported lines when available.

`weeklyCap` holds only token, dollar or credit allowances with their reset cadence, rollover and any 5-hour/7-day/daily token-or-dollar pacing quota (stated past-limit billing stays with the allowance it exhausts, as on DeepRelay; pure billing availability such as optional pay-as-you-go or a per-seat price sits in notes). `rateLimit` holds request/token rate ceilings (per second/minute/hour/5h, provider units and scope preserved), and `concurrentLimit` holds simultaneous requests, in-flight requests, tasks, agents or streams in the provider’s own noun, with queue/wait behaviour where stated. Three states apply: a stated number is shown; an explicitly stated absence of a limit (for example Token Harbor requests/min and concurrency, UnoRouter paid-model limits, xKiro DeepSeek concurrency) is shown as that fact; a limit that exists but is unpublished, or is not stated at all, renders no row — never “No limit”, and never a borrowed upstream, internal or retired-product value (Synthetic’s internal JS concurrency, Fireworks serverless tiers, Mistral API spend-group TPMs and Ozore’s retired plan family stay out). Newly added values are sourced per plan from its `source` page or the matching `research/` file: RouterPlus TPMs and its over-limit wait from its Terms via `research/audit-routerplus-tokenharbor-openkodo.md`; NanoGPT’s 16 in-flight requests and DeepRelay’s default per-key 100 req/s + 200 burst from `research/nanogpt.json` and `research/deeprelay.json`; Experiential’s 10M tokens/min from `research/experiential.json`; OpenDesign Ultra RPMs and OpenKodo req/5h ceilings from `research/opendesign.json` and `research/openkodo.json`; Ollama’s queued excess from `research/ollama.json`. OakLM publishes no numeric rate or concurrency limit on its pricing page or docs (checked live), so its rows are omitted. Old cached data without the new fields still renders: both fields are optional, render only when non-empty, and `userReports` renders only when it is an array.

A `userReports` entry (Openscale first) carries `source`, `date`, `url` and `summary`. It renders under a “User report” heading with a “Read report” link only when the URL is https, opened in a new tab with `rel="noopener"`; all report text is inserted as text, never HTML. One-line speed summaries stay in `tpsReported`.

In the chart and table, Official plan sits beside Last checked in the expanded panel. The same link sits beside Full plan details on each provider tier. It opens the tier’s `source` in a new tab. Some providers share a pricing page across tiers.

Host location appears beside the price and discount in expanded details when the provider has an entry in `providerLocations` in [shared.js](shared.js). The map uses exact provider names as keys. Each value can include `operator` (city and country or country alone), `code` (two-letter uppercase country code for the decorative flag) and `hosting` (separately labeled regions). Omit unknown fields. The operator’s country stays visible as text.

Provider pages keep the catch visible while the facts are closed. Full plan details reveals the remaining fields beneath it. The date stays under the tier name. Up to two tiers can stay open for comparison. A single tier opens by default. Following a tier link opens it and focuses its heading.

The provider count in the hero and the Providers link in navigation open an alphabetical grid below the chart. Each provider name is a link. A separate arrow expands tiers and monthly prices for one provider at a time.

## Search, methodology and export

The headers identify DeepSeek V4.1 Flash 1214. Full model lists remain searchable and available in the CSV.

The Plan details table starts closed with search and its match count visible. Typing a query, following `#plans` or pressing the heading opens it. Matches in usage limits, rate limit, concurrent limit, flattened user reports, speed or notes automatically expand the relevant rows. Model matches return the plan without displaying the list. Clearing search leaves the table open. Legacy `#plan-N` links clear a conflicting filter, open that row and focus its button. Table sorting is independent of chart sorting.

The Methodology link opens the explanation and focuses its summary. The text explains full use, disputed estimates and the two provisional OpenDesign Ultra tiers. The return link leads back to the rankings.

Download CSV sits beside the export note in the footer on every page. It always includes all 54 plans, original model lists and per-$5 estimates. Columns are the explicit stable list `name, provider, pricePerMonth, tokensPer5Worst, tokensPer5Best, weeklyCap, rateLimit, concurrentLimit, tpsOfficial, tpsLive, tpsReported, models, yearlyDiscount, source, lastChecked, notes` (`csvColumns` in [shared.js](shared.js), mirrored in [provider.js](provider.js)); missing values export as empty, never “undefined”. `userReports` is excluded from the CSV. Unavailable estimates export as zero and uncapped estimates as Unlimited in both exporters. Speed columns are `tpsOfficial`, `tpsLive` and `tpsReported`.

## Responsive layout and access

At 920px and below, each bar spans the row beneath the plan name and price. Both estimates have their own labels, and Details stays beside them. Chart text stays at least 14px at default zoom. At 1120px and below, the table groups labeled fields by plan. At 740px and below those fields stack.

At 800px and below, Menu opens a vertical list of links that floats over the page just below the header. Escape returns focus to Menu. Selecting a link, clicking outside or moving focus away closes the list. Filter chips and the reset buttons get a 44px minimum height at 800px and below, and at 480px and below the four chips sit two per row with the count/reset summary full-width beneath them.

Filters and the mix button each open an inline panel. Only one panel opens at a time. Escape closes it and returns focus to its button. My usage keeps keyboard focus inside the dialog until you close it or press Escape. Use the arrow keys to switch units. Enter follows a plan link. Enter or Space toggles details. Escape closes the panel from its button or a link inside it and returns focus to the button. Reduced motion disables transitions and chart reordering animations.

## Local checks

Run `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local page](http://127.0.0.1:8000/). No build step or third-party library is needed.

At 320px, 390px and 1440px, switch units and compare 100millionseek Scale at 7.5B and 15B. Check an unequal range, an unlimited plan and an N/A row. Open Details, try Escape and follow the tier link. Search for a model found only in the CSV and export while filtered. The file should still contain all plans.
