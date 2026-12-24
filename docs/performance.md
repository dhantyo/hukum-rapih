# Performance: how we measure and what we learned

The reader in `web/` serves very large documents. UU 11/2020 alone prerenders to about 7.7 MB of HTML and 88k DOM nodes. That size has decided most of the architecture, so check a change against it before you trust it. This file records how to measure and what each past mistake taught. The decisions themselves are in `docs/decisions/` (0018 to 0020).

## Measure before you change

- **Measure the real artifact.** Build with a fresh corpus (`HUKUM_CORPUS_DIR`, see `web/README.md`) and serve `dist/client` as static files, the way the Cloudflare Worker serves it. Do not measure the node server: it re-renders each page on request, which Cloudflare never does.
- **Use the same harness on both sides.** Use headless Chromium through playwright-core, with 4× CPU throttle and a phone viewport (412×823, DPR 2.625). Take the median of 5 runs, and alternate the runs between the base and the change (A, B, A, B) so machine load hits both equally. Record total blocking time, long tasks, JS heap, FCP and LCP. Check that each run did the work: no errors, no 4xx, same DOM node count.
- **Attribute the time before you fix anything.** Take a CPU profile or a Performance trace and split the time into script, style, layout and paint. Name the function that caused each forced layout or full style recalculation. A fix aimed at a guessed cause has failed here more than once.
- **Measure Worker CPU on the Worker.** Run `wrangler dev` with the inspector profiler on the user isolate. Summing process CPU counts the local R2 simulator too, which production never pays. A local number is a guide, not proof of the 10 ms free-plan limit.
- **Trace invalidations, not only time.** A profile says where time went; a Performance trace with invalidation tracking says which change made the browser restyle or relayout, and the JS stack that forced it. Fonts reloading, sheets inserted and attributes written all show up there and nowhere else.
- **Bound a fix with a ceiling test before building it.** Strip the suspect from the built output (patch the JS, delete the CSS rules) and measure. If even removing it entirely saves little, do not build the proper fix. This ruled out patching ui-sdk Resizable (about 90 ms) and sized the `:has()` redesign (about 0.5 s).
- **Probe single operations on the real page.** Time one `setAttribute`, one stylesheet insert or one `getBoundingClientRect` in the loaded document from the console or a script. Costs depend on the document's size, so a probe on a small test page misleads.
- **Prove motion frame by frame.** For anything that slides or follows (the header, the sticky panel, the compare pills), record each element's position on every animation frame and assert the invariant, for example "the gap between header and panel is constant". Do not judge motion from code or from one screenshot.

## Lessons

### The Worker's CPU limit decides where work runs (2026-11-26)

On the free plan a Worker gets 10 ms of CPU per request. An uncached render of UU 11/2020 took about 1,074 ms, and BUMN about 220 ms, so both failed with Error 1102. No tuning of a render gets 100× faster.

- **Prerender every public page at build and serve it as a static asset** (decision 0019). Cloudflare serves the file without running the Worker. Use Solid's own `prerender-crawler`; do not write a crawler.
- **The files a browser asks for after the first page live in overflow Workers** (decision 0076): the baked answers under `_static/` and the search index. A client navigation and a search run the site Worker to pass the request on; a first page load does not.
- **Move per-request work into the browser when it cannot be prerendered.** Comparisons build in the browser from published pair files (decision 0018) on their own prerendered address (decision 0055): the shell is a static asset, so the Worker maps no pair file. Search runs over the catalog and Pagefind (decision 0020). JavaScript is required (decision 0042), so no page renders on the Worker per request.
- **An edge cache does not rescue a render that fails.** The first, uncached request still runs into the limit. The Cache API also does nothing on `*.workers.dev`.

### A search page on the Worker never fit the limit (2026-12-09)

The no-JavaScript search page (`/cari/hasil/`) cost 5 to 14 ms of CPU at the median and up to 148 ms on a fresh isolate on Cloudflare. A sharded rewrite got warm requests to about 1 ms, but fresh isolates still took 6 to 25 ms, and a Worker starts fresh often. We dropped the page in favour of `/cari/?q=` (decision 0042): a browser-side search answers the same query once the scripts load. When a render cannot be made cheap on a cold isolate, remove it or move it into the browser rather than tuning the warm path.

### A Lampiran gets pages of its own (2026-12-14)

A Lampiran is not part of the law page: a budget law's (UU 60/2024) is 9.8 MB of JSON, more than the
whole of UU 11/2020's page, and in the dev server it did not render at all. Each Lampiran has its own
page and a long one is cut into pages of `PAGE_BYTES` (`pipeline/src/hukum_rapih/corpus/lampiran.py`);
UU 60/2024's became 27 pages of under 1 MB of HTML each, rendered in under 0.7 s in dev.

### Ship precomputed results, not engines (2026-11-26)

We tried computing comparison diffs in the browser with a port of the pipeline's diff. It took a median 407 ms per change at 4× throttle, against 102 ms for building from published pair files. The pipeline already computes the diff once, so ship its output. Halving the pair files (writing only older→newer) cost nothing, because nothing read the reverse direction.

### Hydration cost grows with the text, not with interactivity (2026-11-26)

Hydrating the plain law text created a reactive owner for each DOM node. On UU 11/2020 that was 44% of main-thread time, about 13 s of blocking time at 4× throttle, and 245 MB of heap. The text has no interactive parts of its own.

- **Leave inert text unhydrated.** `LawText` (`web/src/components/law-text.tsx`) rendered the plain text inside `<NoHydration>`. The same page went to 5.2 s of blocking time and 12 MB of heap (PR #36).
- **The trade-off.** A handler or ref inside the unhydrated tree never runs, so attach listeners outside it. Links inside it get no hover preload.
- **Serialized data is cheap in CPU but costs bytes.** A page holding only the hydration data ran about 0.7 s of long tasks on UU 11/2020. That data was about half of a law page's compressed HTML, because `getLaw` sent the whole text a second time for the page to hydrate against.

### Ship a law's own text as a server component (2026-12-09)

`NoHydration` kept the text from hydrating, but the page still carried it twice: once as markup, once in the hydration data. A law's own text is now a Solid server component, `getLawTextView` (`web/src/lib/law-text-view.tsx`). It is a `prerendered()` server function, so the crawl renders it at build and it never runs on the Worker. The page holds only its markup, and a client navigation reads the baked artifact from `_static/`. `getLaw` sends an outline instead of the text (`web/src/lib/text-outline.ts`: BAB and pasal without their content, the anchors, which parts exist), which is all the contents, the settings and the header read. A comparison reads the full text from `getLawText`, which the view bakes for every law that has a text.

- **The rule.** Text that the page only shows ships as server markup. The client gets data only for what it computes with.
- **Behaviour on the text stays document-level.** A server component cannot hold handlers, so the fold listener (`useFolds`) and the preference effects (`useLawTextPreferences`) stay in `LawText`, outside the view, and work on the server markup. Moving the Penjelasan under each pasal moves DOM nodes that the server rendered.
- **Measured on UU 11/2020** (static files, the harness above, median of 5, alternating): HTML 7.16 MB to 4.07 MB (895 KB to 420 KB gzip, 413 KB to 270 KB brotli); hydration data 3.2 MB to 85 KB; blocking time 1.85 s to 1.32 s; long tasks 2.26 s to 1.72 s; JS heap 7.2 MB to 4.0 MB; first paint about 1.16 s to 0.39 s. A merged-text address sheds the unused law text too (`/uu/11/2008/`: hydration data 282 KB to 156 KB).
- **The cost.** The build writes two more files per law with a text (the view and the full text in `_static/`): 6,854 to 10,735 files and 739 MB to 841 MB for the corpus of 2026-12-09, against Cloudflare's 20,000-file limit. A client navigation to a law reads `getLaw`, then the view, one after the other.
- **Collections and drafts (2026-12-14).** Merged collection and draft texts now ship as prerendered server components too: `getCollectionTextView` (`web/src/lib/collection-text-view.tsx`) and `getDraftTextView` (`web/src/lib/draft-text-view.tsx`), with outlined `getCollection` and `getDraftText`, and `collectionTextQuery` loaded on demand by `useSpanText` (`web/src/lib/span-text.ts`) when a collection comparison renders unchanged runs. Measured (alternating 5-run median on static `dist/client`, `7bbb2ac9d` vs integrated `HEAD`, with items 11–14): on the largest merged collection (`/uu/4/2023/`), HTML 6.42 MB to 4.11 MB (779 KB to 438 KB gzip, 336 KB to 221 KB brotli), inline hydration script 2.77 MB to 573 KB, TBT 2.40 s to 1.65 s, FCP 848 ms to 412 ms, LCP 1.06 s to 412 ms, JS heap 10.43 MB to 6.66 MB; on the largest draft (`perampasan-aset` final), HTML 607 KB to 415 KB (71 KB to 40 KB gzip, 40 KB to 30 KB brotli), inline hydration script 202 KB to 16.5 KB, TBT 276 ms to 266 ms, FCP and LCP 232 ms to 180 ms. Total `dist/client` grew from 8,240 files (823 MB) to 10,925 files (871 MB), within Cloudflare's 20,000-file limit.

### A long list of links needs no hydration either (2026-12-24, decision 0081)

A topic page hydrated its list of laws and carried it a second time as hydration data: 272 KB of inline script on the largest. The list is now a server component like a law's text, and only the record without its laws is hydrated: on the same corpus the page went from 813 KB to 564 KB of HTML and from 0.94 s to 0.52 s of blocking time at 4x (numbers in the decision). Any long list of static links on a hydrated page belongs in a server component.

### One scan, not one lookup per entry (2026-12-15)

A trace of UU 11/2020 (static build, phone viewport, CPU 4x) put the biggest script cost in `placeExplanations` (`web/src/lib/law-text-preferences.ts`): it ran `querySelector` over the whole text for each Penjelasan entry (71 on UU 11/2020, 624 on UU 1/2023), a quadratic loop over 37k nodes (261 ms self; 1.37 s on UU 1/2023). It now scans for the markers once into a map. A patch of the built chunk measured blocking time 0.96 s to 0.75 s on UU 11/2020 and 1.93 s to 0.78 s on UU 1/2023. Other suspects (reading place, outline, fold motion, settings, search, fonts) were each under 50 ms at the top. The floor of the page as built is about 0.35 s of blocking time with JavaScript off (parsing 3.87 MB of HTML).

### Hide rows, do not rebuild the list (2026-12-15, decision 0057)

The box is gone (2026-12-15, amended in decision 0057); the rule stands for any filter of the rows: build the list once and hide rows with a class.

The comparison's "Pasal" box built a new list of entries for each filter, so `<For>` mounted every row again when the box was cleared. Dev server, Chromium, 1440 wide, no throttle, `/uu/4/2009/bandingkan/` (148 changed pasal, about 9,760 nodes): clearing the box was one long task of 4.7 to 5.3 s on the base (4 runs; nodes 353 to 9,768); typing one character 149 to 166 ms; the next character after a clear 333 to 359 ms. After: the full list is built once and each row takes a class, so clearing is a long task of 63 to 114 ms (8 runs), typing 61 to 73 ms, the next character 80 to 95 ms, and the node count stays at about 9,760. The contents panel keeps its whole outline mounted and shows a narrowed list over it for the same reason (an intermediate version that rebuilt the panel cost about 120 ms more). Cost: a narrowed page is as large as a whole one. Measure with a `PerformanceObserver` for `longtask` around the click.

### Native elements beat a component per node

A ui-sdk `Collapsible` per fold measured slower on UU 11/2020 than native `<details>`. `<details>` costs no script, and opens on find-in-page and `#pasal-N`. Use a component for the one or two disclosures on a page, never for one per node of a long text. Virtualising the text was ruled out because it breaks Ctrl+F. `content-visibility: auto` keeps the text findable while skipping layout for what is off screen.

### A row built once needs no reactive nodes (2026-12-24)

A comparison's first render spent its time in Solid's runtime, not in layout: on `/ruu/perampasan-aset/bandingkan/` a trace gave about 2.3 s of microtasks and 0.09 s of layout at 4x. Every piece of text went through a `<Switch>` of four `<Match>`, every line through two `<Show>` and a `<For>`, and the compiler wraps each property read inside JSX (`{line.num}`, `class={css(...)}`) in a computation of its own. None of it ever changes: a new pair of versions builds new rows. The rows, lines and pieces are now plain functions (`pasalBlock`, `lineText`, `pieceText` in `web/src/components/compare-block.tsx`, `gridEntry` in `comparison-list.tsx`) that read every value into a constant before the JSX, so the compiler emits one template clone and no computation; the one reactive part left is the `<Show>` that hides an unchanged run. The markup is the same (compared without Solid's marker comments). Production build, phone viewport, 4x, median of 5, rows on screen / longest task / blocking time: UU 4/2009 3.17 s / 1.82 s / 2.47 s to 1.82 s / 0.40 s / 1.15 s; the bill 3.36 s / 2.15 s / 2.74 s to 1.93 s / 0.76 s / 1.23 s; UU 11/2008 1.51 s / 0.31 s / 0.94 s to 1.19 s / 0.20 s / 0.65 s. Attribute with a CPU profile's inclusive time per function of our chunks: the runtime's own frames say only that something reactive ran. For any long list whose items do not change, write the item as a plain function, not a component of `<Show>`s.

### Skipped folds above the reader jump the page (2026-12-15)

`content-visibility: auto` on a top-level fold takes its `contain-intrinsic-size` (60rem) until the fold has been drawn, then its real height. A law opened at a deep link has never drawn the folds above it, so scrolling up swaps each guess for the real height (UU 19/2003: jumps of 686 px and 17,803 px; a BAB of UU 11/2020 is over 300,000 px), and the page jumps. Scrolling top to bottom first hides it, because drawn folds are remembered. The check: open a deep hash, scroll up with 120 px wheel steps and count steps where the scroll position did not move by 120.

- **Do not turn it off.** UU 11/2020 (static build, phone viewport, CPU 4x): blocking time 0.97 s with it, 4.4 s without; layout 56 ms against 2.3 s. UU 19/2003: 0.54 s against 1.12 s.
- **Do not guess smaller boxes.** `content-visibility` on each pasal with one constant (16rem): 51 to 321 jumps over three deep links per law and width, against 5 to 9 on the base. A text-length estimate left jumps of 2,000 to 3,500 px.
- **Measure once.** `useSkippedSizes` / `watchFoldSizes` (`lib/fold-sizes.ts`, decision 0051) draws each rendered skipped box (`data-skip`: top-level folds, comparison rows in `comparison-list.tsx` and unchanged-run pasal in `unchanged-run.tsx`) above the window once in idle time and sets `contain-intrinsic-block-size` to its real height (`none auto ...` in CSS so tall offscreen rows do not widen `ScrollRow`). Result on deep links near the middle and bottom of UU 19/2003 and UU 11/2020 at 1440 and 390 px wide: 0 jumps (base: 9, 9, 7 and 5). Result on compare views at 1440 and 390 px wide after jumping to the bottom 15% (dev server): 0 jumps on UU 19/2003 (base: 60 and 45), UU 4/2023 (base: 20 and 14, plus 0 inside an open `UnchangedRun`), RUU Perampasan Aset (base: 29 and 26), and UU 19/2003 in-place comparison with and without "Yang berubah saja" (0).
- **Cost of the measuring** (static build, phone viewport, CPU 4x, median of 3, first paint unchanged everywhere): a law opened at the top is the same (UU 11/2020 blocking time 0.99 s against 0.96 s; UU 19/2003 0.53 s against 0.54 s; UU 1/2023 1.88 s against 1.88 s). A deep link pays for laying out the text above it: UU 19/2003 `#pasal-93` blocking time 0.67 s to 0.74 s, layout and style 0.42 s to 0.83 s; UU 1/2023 `#pasal-468` 1.90 s to 2.17 s, layout and style 0.20 s to 1.22 s; UU 11/2020 `#pasal-176` 1.16 s to 2.73 s, layout and style 0.19 s to 2.15 s. The work waits for idle slots and stops at the first input, but one fold is one task (the largest BAB of UU 11/2020 took about 0.2 s at 1x). On `/uu/19/2003/?v=uu_19_2003,uu_16_2025` (dev server, 4x CPU, phone viewport), turning `content-visibility` off raised layout from 227 ms to 738 ms and style from 209 ms to 534 ms.
- **Arriving at a hash (2026-12-15, decision 0056).** A reload or a client navigation to a deep hash landed in the wrong part of the text: restoring replays a pixel offset from the measured layout into the guessed one, and the router scrolls before the boxes grow. Dev server, Chromium, 1440 and 390 wide, 1x and 4x CPU, UU 19/2003, UU 11/2008, UU 1/1974, UU 11/2020 (7 hashes: BAB, pasal, Penjelasan), a reload each: wrong final place in 27 of 28 runs on the base (the target 1,300 to 332,000 px off), 0 of 28 after; a fresh open was right before and after (0 of 28). Client navigations (contents link, search result, "Ke pasal", a comparison with `?v=`, back): wrong before for UU 11/2020 `#pasal-176` from a search result (9,300 and 13,400 px past), a link into a closed fold and back, right after. Not driven: "Ke pasal" at 390 wide (its box is in the drawer); the "Tutup semua" then link case at 1440 shows the right final place but the run counts the closing as a move. The scroll still changes several times (`scrollY` changes 6 to 15 times per open), but the target stays within 1 px of its place in every sampled frame after landing (with `overflow-anchor: none`, a stand-in for a browser without scroll anchoring, a fresh open of UU 19/2003 `#chp_XI` ended 39,000 px off on the base; after, a fresh open and a reload of UU 19/2003, UU 11/2020 and UU 1/1974 all end in place). Cost: top of a law unchanged (blocking time 1.71 s to 1.38 s, and 2.28 s to 2.44 s on UU 11/2020, within the spread). Measure motion with `requestAnimationFrame` plus a `MessageChannel` post: a read in the `requestAnimationFrame` callback itself forces layout before the `ResizeObserver` correction and reports a shift that was never drawn.

### Animate transforms from one trigger, never layout properties (2026-11-26)

The sticky side panel jumped when the header slid back in. Two fixes failed before the third worked:

1. **A transitioned custom property on `<html>`** that drove the panel's `top` and height. The browser restyled and relaid the document on every frame, while the header's transform ran off the main thread, so the two drifted apart.
2. **A transform tied to the header's mode** that moved the panel whenever the header hid. That included when the panel was not yet stuck, so the panel was pulled out of place near the top of the page.

What worked: on each show/hide flip, measure which marked elements (`data-under-header`) the flip actually moved, then start one Web Animation per element with the header transition's own duration and easing (`slideFollowers` in `web/src/lib/header-follow.ts`). A per-frame record showed the header-to-panel gap constant to 0.1 px. Both failures shared one wrong premise: that the follower should react to the header's mode. Whether it moves depends on whether it is stuck, which only a measurement can tell.

2026-12-09: replaced. The header got a fixed height, and its `transform` and each sticky element's `top` now read one transitioned custom property, so they move in the same frame and nothing is measured (`web/docs/motion.md`). Fix 1 drifted because the header ran its own compositor transition beside it. The property is set on the header and each sticky element, not on `<html>`: set on `<html>` it restyled the whole of UU 11/2020 each frame, about 120 ms of style work a frame (dev server, 4x CPU throttling) against about 25 ms before; set on its readers, about 45 ms.

2026-12-15: on desktop (`> 960 px`), the header stays `position: sticky; top: 0` with no scroll listener (`web/docs/motion.md`), and below `960 px` only `<header>` animates via compositor `transform`, dropping `data-header` on `<html>`, `--header-shown`, and `underHeader.offset`. Sticky panels and bars keep constant `top` values and never animate layout properties, and the header hides on a scroll of 8 px or more (2026-12-15, simplified: one `data-hidden` attribute, `lib/header-follow.ts` only). On UU 11/2020 (dev server, 4× CPU throttle), the hide-on-scroll animation went from 21 layouts / 21 style recalcs (206 ms style, with a 128 ms frame stall) to 4 ms style and 60 fps compositor frames with zero panel movement.

### "No jump" means the layout stays put, not a smoother animation (2026-11-26)

Folds looked like they jumped when opened. A height animation did not help, because the cause was spacing: heading styles under `:not([open])` gave closed folds different margins from open ones, so every trigger moved 40 px. Make spacing around a trigger independent of its state ([web/docs/document-pages.md](../web/docs/document-pages.md#collapsibles)). Check it by recording each summary's position before and after toggling. It must not move.

### Find who invalidated the layout before you blame the reads (2026-11-27)

After #36, about 68% of what remained on UU 11/2020 was native style and layout: three full layouts and six full style recalculations during start-up. The first profile blamed our own reads (ui-sdk Resizable's measurement, header-follow's slot sizing). A trace with invalidation tracking showed otherwise: two of the three layouts came from ui-sdk inserting its `<style>` sheets at the front of `<head>`, ahead of the sheet with the `@font-face` rules. Each insert rebuilt the font set, so the whole document was laid out again, at about 240 ms each.

- **Let ui-sdk use constructed sheets.** A `csp-nonce` meta in `web/src/document.tsx` switches it to adopted stylesheets, and `@layer ui-sdk, reset;` in `web/src/styles/stylex.css` keeps the cascade order. Layout time on UU 11/2020 went from 3.5 s to 0.8 s.
- **Write page-level state only when it changes.** header-follow wrote a root custom property equal to its default at start-up (`web/src/lib/header-follow.ts`); it now writes only on a change.
- **Measure what a suspect costs before you fix it.** Rewriting the `<html>` preference attributes with the same values measured free. Patching out Resizable's measurement saved about 90 ms, within noise. Neither was changed.
- **Replaced (2026-12-14).** Replaced all five `<html>`-anchored `:has()` rules (`COMPARING`, `FOLDED`, `COLUMNS`, `ONLY_CHANGED`, `SHOW_SAME`) with an explicit `DocLayout` prop (`comparing`, and a `wideColumns` since removed, decision 0055), reactive Solid signals via `LabelledCheckbox`, and local StyleX markers (`onlyChanged`, `showSame` in `web/src/styles/markers.stylex.ts`). On `/uu/11/2020/` (alternating 5-run median on static `dist/client`, `7bbb2ac9d` vs integrated `HEAD`), TBT went from 1.18 s (1.17–1.22 s) to 0.96 s (0.94–1.00 s) and long tasks from 5 (1.43 s) to 2 (1.06 s). Dropping the broad `ScrollArea` `:has()` rule also restored the `s5` start gutter on non-comparing pages with a `VersionStrip`.

## Measured numbers

Each row was measured with the harness above: headless Chromium, 4× CPU throttle, phone viewport, median of 5, on static files.

| Page | Before #36 (TBT, heap) | After #36 (TBT, heap) | After #39 (TBT) |
|---|---|---|---|
| /uu/11/2020/ | 13.0 s, 245 MB | 5.2 s, 12 MB | 3.3 s |
| /koleksi/bumn/ | 3.2 s, 52 MB | 1.5 s, 6 MB | 0.9 s |
| /koleksi/minerba/ | 3.5 s, 50 MB | 1.5 s, 7 MB | 1.0 s |
| draft (perampasan-aset) | 1.9 s, 27 MB | 0.6 s, 5 MB | 0.5 s |
| /uu/11/2008/ | 1.3 s, 16 MB | 0.7 s, 6 MB | 0.45 s |

Worker CPU per request (`wrangler dev`, inspector profiler, median of 9, 2026-11-26):

| Request | Rendered on the Worker | Now |
|---|---|---|
| /uu/11/2020/ | 1,074 ms | static asset, no Worker CPU |
| /koleksi/bumn/ | 220 ms | static asset |
| /cari/?q=… (now /peraturan/?q=…) | 18–28 ms | static page, search in the browser |
| /cari/hasil/?q=… (no JavaScript) | 5–14 ms median, up to 148 ms on a fresh isolate (Cloudflare) | removed, decision 0042 |

2026-12-09, the server-component text on another machine, so compare the two columns with each other, not with the table above:

| Page | `NoHydration` (TBT, heap) | Server component (TBT, heap) |
|---|---|---|
| /uu/11/2020/ | 1.85 s, 7.2 MB | 1.32 s, 4.0 MB |

2026-12-14, PR #76 (`7bbb2ac9d` vs integrated `feat/redesign` with web items 11–14, alternating 5-run median on static `dist/client`):

| Page | Before (TBT, heap) | After (TBT, heap) | Notes |
|---|---|---|---|
| /uu/11/2020/ | 1.18 s, 5.22 MB | 0.96 s, 6.45 MB | `:has()` rules removed, re-casing spans dropped (DOM nodes 42,984 to 36,995) |
| /uu/4/2023/ | 2.40 s, 10.43 MB | 1.65 s, 6.66 MB | Merged collection text server component (`getCollectionTextView`); hydration script 2.77 MB to 573 KB |
| draft (perampasan-aset final) | 0.28 s, 5.01 MB | 0.27 s, 5.26 MB | Draft text server component (`getDraftTextView`); hydration script 202 KB to 16.5 KB |

Add a row when a change moves one of these numbers, and give the date and the PR.
