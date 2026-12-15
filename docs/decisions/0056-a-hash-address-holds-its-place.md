# 0056 An address with a hash lands once and holds its place

Date: 2026-12-15 · Decided by: the operator (a link or reload to `/uu/19/2003/#chp_XI` must not jump); change by Claude

Refines [0051](0051-measure-skipped-folds-above-the-reader.md): that decision made scrolling up from a deep link steady; this one makes arriving at it steady.

## What

- **Cause.** A skipped fold (`content-visibility: auto`) has a guessed height until it is drawn. Two things put the reader in the wrong part of the text because of it: a **reload** (the browser restores the pixel offset the reader had in the measured layout, but the page now has the guesses: `/uu/19/2003/#chp_XI` ended on the Penjelasan, 3,900 px below the BAB, as the operator saw), and a **client navigation** to a deep hash (the router scrolls in the guessed layout and the boxes then grow: UU 11/2020 `#pasal-176` from a search result ended 9,000 px past the pasal). A fresh open of the address was already right, because Chromium keeps the fragment target in view while the page loads.
- **Restoring is off for an address with a hash** (`HASH_RESTORE_SCRIPT`, `lib/hash-landing.ts`, inline in the head so it runs before the browser restores): `history.scrollRestoration = "manual"`.
- **`holdHash(target)`** (`lib/hash-landing.ts`, called by `useFolds` in `components/law-fold.tsx` for the router's `location.hash`, on first load and on every later change): opens the folds around the target, scrolls it into view and keeps it at its `scroll-margin-top`. A `ResizeObserver` on the skipped boxes (`data-skip`) undoes each size change before the frame is drawn. The reader's first wheel, touch, key or mouse-down ends it, so it never fights the reader; the idle measuring of 0051 goes on as before.
- **`whenInPage`** waits for the target when the page that holds it is rendered but not yet attached (a route change renders before it shows).

## Why not the other ways

- **Measure every fold above the target before the first scroll, hiding the text meanwhile.** The idle measuring costs the same work; doing it at once freezes a large law (docs/performance.md: on UU 11/2020 `#pasal-176` the layout of the text above took 2.15 s at 4x) and hides the text for that time, to fix a position that the observer holds for no extra layout.
- **Render everything above the target `content-visibility: visible`, then back to `auto`.** The same layout cost, and 0051 found Chromium does not remember the sizes from it.
- **Scroll anchoring alone.** Chromium's own anchoring held a fresh open but not the two cases above.
- **Restore by an anchor (the BAB or pasal under the top) instead of a pixel offset.** It would also fix a reload or a return with no hash, which this does not. Not done: the router's restoration keeps pixel offsets, and the operator's report was about hashes.

## Cost

Nothing at the top of a law: no hash, no observer. A hash adds one observer over the skipped boxes until the reader's first input. Blocking time and first paint at the top of UU 19/2003 and UU 11/2020 did not move (dev server, 4x, phone viewport, median of 3, base against change: 1.71 s to 1.38 s and 2.28 s to 2.44 s, within the spread of runs).

## Known gaps

- A reload draws one frame at the browser's clamped offset before the head script runs.
- Only Chromium was driven (Chromium and Brave). Firefox and WebKit would not start in the test machine. The observer does not rely on scroll anchoring: with `overflow-anchor: none` as a stand-in, a fresh open and a reload end in place on UU 19/2003, UU 11/2020 and UU 1/1974 (the base ended 39,000 px off on UU 19/2003).
- A reload or a return with no hash still restores a pixel offset into the guessed layout.
