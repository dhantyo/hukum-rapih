# 0095 The Peraturan list scrolls in its own box

Date: 2026-12-27 · Decided by: the operator (asked for a highest height and filters that stay); change by Claude

## What

- On a wide and high enough window (`media.roomy`) the rows scroll in a box (`web/src/components/list-scroll.tsx`)
  that takes the height the window leaves. The filters, the rows and the page links are in view together. The year stays
  at the top of the box while its laws pass. The laws found by a search have the same box, so the full-text results
  below them are near.
- On a tablet, a phone or a low window there is no box and the page scrolls.
- The filters are sticky under the header. Where the header hides on the way down, they move up with it.
- Another list starts at the top. A return by back, or a reload, comes back to the place where the list was left.

## Why

A page of 50 laws was about 4,000px high: the filters went out of view after a few rows and the page links stood at
the very end. On a phone a box inside a scrolling page catches the finger and leaves little room for the rows.

## Cost

- The place in the list is kept by our own code (`web/src/lib/list-place.ts`), since the browser and the router
  restore only the scroll of the window. A place left without a click or a page change is not kept.
- On a phone the filters take about 150px of the window while the reader scrolls.
