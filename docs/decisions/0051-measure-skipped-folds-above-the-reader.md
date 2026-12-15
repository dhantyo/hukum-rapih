# 0051 Measure the skipped folds above the reader once, in idle time

Date: 2026-12-15 · Decided by: the operator (a simple fix, no jiggle, acceptable speed); change by Claude

## What

- A top-level fold (a BAB, the Penjelasan) stays `content-visibility: auto` with `contain-intrinsic-size: none auto 60rem`, and comparison rows (`comparison-list.tsx`, `none auto 12rem`) and unchanged-run pasal (`unchanged-run.tsx`, `none auto 8rem`) stay `content-visibility: auto` too, because turning it off costs several times the layout and blocking time (`docs/performance.md`).
- When the reader lands low in a law or a comparison (a deep link, a jump in the contents, an opened unchanged run), `useSkippedSizes` / `watchFoldSizes` (`lib/fold-sizes.ts`) draws each visible skipped box above the window once, nearest first, in idle slots and only while no wheel, touch, key or pointer input came in the last moment. It keeps the real height as an inline `contain-intrinsic-block-size: auto <height>px` (never `contain-intrinsic-size`, which would set the inline width too and stretch a horizontal scroll row). Scrolling up then meets no box whose height is a guess, so the page does not jump.
- A page opened at the top does nothing: no fold is above the window.

## Why not the other ways

- **`content-visibility` on the pasal instead of the BAB** (a constant near the median pasal height): the real heights run from 4rem to over 1000rem (UU 11/2020), so every placeholder was wrong by a different amount and the page jumped more often: 51 to 321 scroll-position jumps against 5 to 9 per three deep links.
- **A size estimated from the text length** (the first try of a Claude worker): still off by thousands of pixels on some folds.
- **Drawing a fold with `content-visibility: visible` and putting it back**: Chromium does not remember that height, so the size must be set by hand.

## Cost

A law opened at the top costs nothing (UU 11/2020, UU 19/2003, UU 1/2023: blocking time, layout and style unchanged). A deep link pays once, after first paint, for laying out the text above it: on UU 11/2020 blocking time rose from about 1.2 s to 2.7 s with the layout of the whole text above the link. First and largest paint did not move.

Refined by [0052](0052-a-hash-address-holds-its-place.md): arriving at a hash (reload, client navigation) holds its place.
