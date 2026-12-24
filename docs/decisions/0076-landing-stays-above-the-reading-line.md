# 0076 A landing stays above the reading line, and a repeated click lands again

Date: 2026-12-24 · Decided by the owner ("do all" of the open contents-panel bugs); change by Claude

Refines [0056](0056-a-hash-address-holds-its-place.md).

## What was wrong

- **A BAB stayed closed in the contents panel.** `holdHash` centred a target that fits under the
  header. The panel names the BAB being read by the last BAB heading above the reading line, 30%
  down the window (`lib/reading-place.ts`). A short BAB centred sits below that line:
  on UU 11/2008 at 1440 × 900, BAB XII (247px) landed at 358px, below the line at 270px, so the
  panel kept BAB XI current and BAB XII's pasal grid stayed closed. A short first pasal of a BAB,
  reached by "Ke pasal" or a search hit, did the same.
- **A second click on the same pasal or BAB landed under the header.** The panel's links leave the
  jump to the browser (`target="_self"`); a link to the hash the page is already at fires no
  `hashchange`, so `holdHash` did not run and the browser put the target's top edge at 0.

## What

- `placeFor` (`lib/hash-landing.ts`) centres a target in the room under the header but never at
  or below the reading line; one taller than the room still starts at its `scroll-margin-top`.
  The line is one constant, `READING_LINE` in `lib/reading-place.ts`, read by both.
- `useFolds` (`components/law-fold.tsx`) listens for clicks, in the capture phase, on a link to the
  hash the page is already at (`repeatedHash`), cancels the browser's jump and lands the target as
  a new hash would. A click with a modifier key is left alone.

Checked on the dev server: clicking every BAB in the panel, 40 wheel scrolls and 25 jumps, on
UU 11/2008, UU 4/2009, UU 1/1974, UU 19/2003 and UU 11/2020: the panel marks and opens the BAB a
ruler at the line gives, every time (UU 11/2008 failed twice before). A second click lands where the
first did; in the phone drawer the drawer still closes.

## What we gave up

- A short target is no longer in the middle of the window when the middle is below the line: it sits
  just above the line.
- The BAB's chevron in the panel still takes no pointer: the row's link opens it (`web/docs/document-pages.md`).
