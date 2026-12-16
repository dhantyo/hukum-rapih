# 0053 Mark the BAB being read, not the pasal

Date: 2026-12-15 · Decided by: the operator

Narrows the contents that follow the reader in [0049](0049-the-strip-chooses-and-the-contents-follow.md).

## What

- The contents mark only the BAB being read (`aria-current`, its pasal grid open, its tick). The pasal cell "in view" is no longer marked,. The "you are here" line above the text at drawer widths was removed on 2026-12-15: the drawer's tab on the left edge already opens the contents.
- `createReadingPlace` (`web/src/lib/reading-place.ts`) watches the BAB dividers alone, with one observer, so a page binds about a dozen elements instead of hundreds.
- The panel scrolls itself to the marked BAB with `scrollIntoView({ block: "nearest", container: "nearest" })`, not rectangle maths.
- "Ke pasal" and the pasal links in the grids stay as the way to a pasal.
- A plain signal read by every row was measured and rejected: scrolling UU 11/2020 at 4x CPU, each BAB change re-ran 61 computations (about 35 ms from first to last) against 9 (under 4 ms) when a row reads `here[its id]` from a store keyed by BAB, so the keyed `here` stays, now for the BAB only.

## Why

One screen holds many pasal, so "the" pasal being read is a guess: it was whichever heading last crossed a line. It had no use that the BAB marker and "Ke pasal" do not cover, and it cost an observer target and a keyed row for every pasal on the page.

## Given up

A reader no longer sees which pasal of the open BAB is near the top of the window; they find it with the BAB marker, the grid and "Ke pasal".
