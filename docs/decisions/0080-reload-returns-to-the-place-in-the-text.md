# 0080 A reload or a return comes back to the same place in the text

Date: 2026-12-24 · Decided by the owner (asked to fix landing in another part of a law on a reload); change by Claude

Closes the known gap of [0056](0056-a-hash-address-holds-its-place.md): a reload or a return with no
hash restored a pixel offset into the guessed heights of skipped folds
([0051](0051-measure-skipped-folds-above-the-reader.md)). On a production build, 1440 × 900, after
scrolling down with the wheel (2026-12-24): UU 4/2009 at Pasal 60B came back at Pasal 96 on a reload
and at Pasal 158 on a return; UU 11/2020 in BAB III came back in its Penjelasan, 466,000 px further.

## What

- **The place is the element at the top of the window**, not a pixel offset: while the reader
  scrolls (`SAVE_PAUSE_MS` after the last scroll), `keepReadingPlace` (`web/src/lib/reading-place-memory.ts`)
  stores the innermost element with an id in the law's text under a point just below the header,
  and how far below the window's top edge it was, in `sessionStorage`, by the router's history
  entry (`_depth`), so each entry keeps its own place.
- **On a reload or a return by back or forward** (the navigation type, or a `popstate`), with no
  hash, it waits until the browser and the router have restored their offset (after `load`, a task
  later), opens the folds around that element and holds it where it was (`holdAt` in
  `lib/hash-landing.ts`, the hold of 0056 with a given place) until the reader's first input. A
  fresh visit starts at the top; an address with a hash lands on its target (0056).
- `useFolds` (`components/law-fold.tsx`) runs it for every law, merged and draft text.

Checked on the dev server, wheel down then reload, then away and back: UU 4/2009, UU 11/2020 and
UU 19/2003 come back at the same element (UU 4/2009 came back at Pasal 174 before, there).

## What we gave up

- The router's own offset is still restored first, so a reload can show the wrong part of the text
  for a moment before the hold moves it.
- A comparison and a Lampiran page keep the router's offset.
