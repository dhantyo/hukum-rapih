# Performance: how we measure and what we learned

The reader in `web/` serves very large documents. UU 11/2020 alone prerenders to about 7.7 MB of HTML and 88k DOM nodes. That size has decided most of the architecture, so check a change against it before you trust it. This file records how to measure and what each past mistake taught. The decisions themselves are in `docs/decisions/` (0018 to 0020).

## Measure before you change

- **Measure the real artifact.** Build with a fresh corpus (`HUKUM_CORPUS_DIR`, see `web/README.md`) and serve `dist/client` as static files, the way the Cloudflare Worker serves it. Do not measure the node server: it re-renders each page on request, which Cloudflare never does.
- **Use the same harness on both sides.** Use headless Chromium through playwright-core, with 4× CPU throttle and a phone viewport (412×823, DPR 2.625). Take the median of 5 runs, and alternate the runs between the base and the change (A, B, A, B) so machine load hits both equally. Record total blocking time, long tasks, JS heap, FCP and LCP. Check that each run did the work: no errors, no 4xx, same DOM node count.
- **Attribute the time before you fix anything.** Take a CPU profile or a Performance trace and split the time into script, style, layout and paint. Name the function that caused each forced layout or full style recalculation. A fix aimed at a guessed cause has failed here more than once.
- **Measure Worker CPU on the Worker.** Run `wrangler dev` with the inspector profiler on the user isolate (`.github/scripts/worker-cpu/profile-local.mjs`). Summing process CPU counts the local R2 simulator too, which production never pays. A local number is a guide, not proof of the 10 ms free-plan limit: a sample after a pause carries the whole pause, so the local max reads up to 20 ms where Cloudflare measures under 5.
- **Prove the CPU limit on Cloudflare.** Run the **Worker CPU check** workflow (`.github/workflows/worker-cpu-check.yml`). It deploys the commit as `web-r2-trial`, redeploys 24 times for cold isolates, loads one address per minute (30 in a row, then 3 bursts of 20) and reads `cpuTime` per minute from Workers Analytics (`workersInvocationsAdaptive`: quantiles and `max`) and per request from `wrangler tail`. The Workers deploy token reads both. Report the max, not the median. Start it by hand on the branch (`gh workflow run worker-cpu-check.yml --ref <branch>`), then once more with `-f cleanup=true` to delete the trial Worker and its builds.
- **Trace invalidations, not only time.** A profile says where time went; a Performance trace with invalidation tracking says which change made the browser restyle or relayout, and the JS stack that forced it. Fonts reloading, sheets inserted and attributes written all show up there and nowhere else.
- **Bound a fix with a ceiling test before building it.** Strip the suspect from the built output (patch the JS, delete the CSS rules) and measure. If even removing it entirely saves little, do not build the proper fix. This ruled out patching ui-sdk Resizable (about 90 ms) and sized the `:has()` redesign (about 0.5 s).
- **Probe single operations on the real page.** Time one `setAttribute`, one stylesheet insert or one `getBoundingClientRect` in the loaded document from the console or a script. Costs depend on the document's size, so a probe on a small test page misleads.
- **Prove motion frame by frame.** For anything that slides or follows (the header, the sticky panel, the compare pills), record each element's position on every animation frame and assert the invariant, for example "the gap between header and panel is constant". Do not judge motion from code or from one screenshot.

## Lessons

### The Worker's CPU limit decides where work runs (2026-11-26)

On the free plan a Worker gets 10 ms of CPU per request. An uncached render of UU 11/2020 took about 1,074 ms, and BUMN about 220 ms, so both failed with Error 1102. No tuning of a render gets 100× faster.

- **Prerender every public page at build** (decision 0019) and pass the stored page on from R2 (decision 0031). Use Solid's own `prerender-crawler`; do not write a crawler.
- **Move per-request work into the browser when it cannot be prerendered.** Comparisons build from published pair files (decision 0018). Search runs over the catalog and Pagefind (decision 0020). Only the no-JavaScript search (`/cari/hasil/`) still renders on the Worker, at about 10 ms per query.
- **An edge cache does not rescue a render that fails.** The first, uncached request still runs into the limit. The Cache API also does nothing on `*.workers.dev`.

### Passing a stored body on costs no CPU, whatever its size (2026-12-08)

A Worker that returns an R2 object's body stream untouched never touches the bytes in JavaScript: the runtime pipes them. On Cloudflare the 6.9 MB UU 11/2020 cost no more CPU than a 36 KB draft index, and a request that returns nothing cost 0.1 ms at the median. Wall time was 200 ms to 1 s; CPU was about 1 ms.

- **Store pages compressed.** brotli at build cut the site (2,135 pages and 2,133 baked results) from 694 MB to 66 MB and cost no Worker CPU: raw, gzip and brotli measured the same. Cloudflare's edge re-encodes a stored `br` body for a client that does not accept it, outside the Worker's CPU (a request with `Accept-Encoding: identity` measured the same).
- **Never read the body.** Parsing, rewriting or decompressing a 7 MB page in the Worker would cost what a render costs. The release goes into the HTML at build, not at request time.

### Ship precomputed results, not engines (2026-11-26)

We tried computing comparison diffs in the browser with a port of the pipeline's diff. It took a median 407 ms per change at 4× throttle, against 102 ms for building from published pair files. The pipeline already computes the diff once, so ship its output. Halving the pair files (writing only older→newer) cost nothing, because nothing read the reverse direction.

### Hydration cost grows with the text, not with interactivity (2026-11-26)

Hydrating the plain law text created a reactive owner for each DOM node. On UU 11/2020 that was 44% of main-thread time, about 13 s of blocking time at 4× throttle, and 245 MB of heap. The text has no interactive parts of its own.

- **Leave inert text unhydrated.** `LawText` (`web/src/components/law-text.tsx`) renders the plain text inside `<NoHydration>`. The same page went to 5.2 s of blocking time and 12 MB of heap (PR #36).
- **The trade-off.** A handler or ref inside the unhydrated tree never runs, so attach listeners outside it. Links inside it get no hover preload.
- **Serialized data is cheap in CPU but costs bytes.** A page holding only the hydration data ran about 0.7 s of long tasks on UU 11/2020. That data is still about half of a law page's compressed HTML.

### Native elements beat a component per node

A ui-sdk `Collapsible` per fold measured slower on UU 11/2020 than native `<details>`. `<details>` costs no script, opens on find-in-page and `#pasal-N`, and works without JavaScript. Use a component for the one or two disclosures on a page, never for one per node of a long text. Virtualising the text was ruled out because it breaks Ctrl+F. `content-visibility: auto` keeps the text findable while skipping layout for what is off screen.

### Animate transforms from one trigger, never layout properties (2026-11-26)

The sticky side panel jumped when the header slid back in. Two fixes failed before the third worked:

1. **A transitioned custom property on `<html>`** that drove the panel's `top` and height. The browser restyled and relaid the document on every frame, while the header's transform ran off the main thread, so the two drifted apart.
2. **A transform tied to the header's mode** that moved the panel whenever the header hid. That included when the panel was not yet stuck, so the panel was pulled out of place near the top of the page.

What worked: on each show/hide flip, measure which marked elements (`data-under-header`) the flip actually moved, then start one Web Animation per element with the header transition's own duration and easing (`slideFollowers` in `web/src/lib/header-follow.ts`). A per-frame record showed the header-to-panel gap constant to 0.1 px. Both failures shared one wrong premise: that the follower should react to the header's mode. Whether it moves depends on whether it is stuck, which only a measurement can tell.

### "No jump" means the layout stays put, not a smoother animation (2026-11-26)

Folds looked like they jumped when opened. A height animation did not help, because the cause was spacing: heading styles under `:not([open])` gave closed folds different margins from open ones, so every trigger moved 40 px. Make spacing around a trigger independent of its state ([web/docs/document-pages.md](../web/docs/document-pages.md#collapsibles)). Check it by recording each summary's position before and after toggling. It must not move.

### Find who invalidated the layout before you blame the reads (2026-11-27)

After #36, about 68% of what remained on UU 11/2020 was native style and layout: three full layouts and six full style recalculations during start-up. The first profile blamed our own reads (ui-sdk Resizable's measurement, header-follow's slot sizing). A trace with invalidation tracking showed otherwise: two of the three layouts came from ui-sdk inserting its `<style>` sheets at the front of `<head>`, ahead of the sheet with the `@font-face` rules. Each insert rebuilt the font set, so the whole document was laid out again, at about 240 ms each.

- **Let ui-sdk use constructed sheets.** A `csp-nonce` meta in `web/src/document.tsx` switches it to adopted stylesheets, and `@layer ui-sdk, reset;` in `web/src/styles/stylex.css` keeps the cascade order. Layout time on UU 11/2020 went from 3.5 s to 0.8 s.
- **Write page-level state only when it changes.** header-follow wrote a root custom property equal to its default at start-up (`web/src/lib/header-follow.ts`); it now writes only on a change.
- **Measure what a suspect costs before you fix it.** Rewriting the `<html>` preference attributes with the same values measured free. Patching out Resizable's measurement saved about 90 ms, within noise. Neither was changed.
- **Next limit.** Rules anchored on `<html>` with `:has()` (`COMPARING`, `FOLDED`, `COLUMNS`, `ONLY_CHANGED`, `SHOW_SAME`) make any insert anywhere restyle the whole document. Stripping them saved about 0.5 s more on UU 11/2020, but they carry the no-JavaScript comparison layout, so replacing them is its own task.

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
| /uu/11/2020/ | 1,074 ms | stored page from R2, see below |
| /koleksi/bumn/ | 220 ms | stored page from R2 |
| /cari/?q=… | 18–28 ms | static page, search in the browser |
| /cari/hasil/?q=… (no JavaScript) | — | about 10 ms locally; 7 ms median, 107 ms max on Cloudflare (below) |

Worker CPU of a stored page passed on from R2, on Cloudflare (Workers Analytics, `cpuTime` per one-minute slot of about 90 requests, 30 in a row and 3 bursts of 20; cold is 24 requests right after a redeploy, from the tail, whole milliseconds), 2026-12-08, a minimal trial Worker that reads the pointer and returns the body (run 48138194851):

| Page (raw size) | raw p50 / p99 / max | gzip stored | brotli stored | no compression asked | cold max |
|---|---|---|---|---|---|
| /uu/11/2020/ (6.9 MB) | 0.34 / 1.0 / 1.0 ms | 0.60 / 2.2 / 2.2 ms | 1.0 / 4.8 / 4.8 ms | 0.99 / 3.5 / 3.5 ms | 3 ms |
| /koleksi/bumn/ (1.3 MB) | 0.70 / 1.9 / 1.9 ms | 0.68 / 1.9 / 1.9 ms | 0.56 / 1.4 / 1.5 ms | 0.58 / 1.7 / 1.7 ms | 3 ms |
| draft-final document (612 KB) | 0.57 / 1.5 / 1.5 ms | — | 0.62 / 3.5 / 3.5 ms | — | — |
| /ruu/perampasan-aset/ (36 KB) | 0.89 / 4.2 / 4.2 ms | — | 0.52 / 1.2 / 1.2 ms | — | — |
| /uu/11/2008/ (399 KB) | 0.55 / 1.3 / 1.3 ms | 0.68 / 3.7 / 3.7 ms | 0.65 / 2.7 / 2.7 ms | — | 2 ms |
| an empty response | 0.14 / 0.5 / 0.5 ms | | | | |

The web Worker itself on Cloudflare, 2026-12-08 (run 48168672248, same method; the app is imported only for a request no stored file answers):

| Request | p50 / p99 / max | cold max (tail) |
|---|---|---|
| /uu/11/2020/ | 1.1 / 4.6 / 4.6 ms | 5 ms |
| /uu/11/2020/, no compression asked | 0.47 / 1.8 / 1.8 ms | |
| /koleksi/bumn/ | 0.64 / 2.8 / 2.8 ms | 6 ms |
| draft-final document | 0.95 / 3.8 / 3.8 ms | 6 ms |
| /ruu/perampasan-aset/ | 0.39 / 1.8 / 1.8 ms | |
| /uu/11/2008/ | 0.36 / 0.86 / 0.86 ms | 5 ms |
| a `_static/<build>/` result | 0.40 / 0.94 / 0.94 ms | |
| law-catalog.json | 0.91 / 2.0 / 2.0 ms | |
| pagefind.js | 0.36 / 0.73 / 0.73 ms | |
| a comparison index | 0.34 / 0.66 / 0.66 ms | |
| a page that does not exist | 0.30 / 0.97 / 0.97 ms | |
| /cari/hasil/?q=pajak (rendered by the app) | 7.3 / 107 / 107 ms | |

A second run of the same commit (attempt 2) measured page maxima of 2.1 to 5.3 ms and release files at most 3.9 ms, with one exception: the first request of the /ruu/perampasan-aset/ minute took 10.1 ms of CPU and 386 ms of wall time (the others about 150 ms), most likely a new isolate. /cari/hasil/ reached 233 ms. The minutes of the cold rounds (24 redeploys, 4 pages each) measured p99 and max 3.3 to 6.6 ms in both runs. Before the app was imported lazily, the catalog and Pagefind files went through it and reached 7 to 7.6 ms (run 48154966753).

Add a row when a change moves one of these numbers, and give the date and the PR.
