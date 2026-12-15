# Motion

The header that follows the scroll, and the comparer's two text columns that trade places. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## The header that follows the scroll

`<header>` in `site-header.tsx` is `position: sticky; top: 0` at every width. Below `960 px`, `followHeader` (`lib/header-follow.ts`, tested in `header-follow.test.ts`) writes one attribute, `data-hidden`, on `<header>` alone, never on `<html>`: set while the page scrolls down past the header's height, cleared when it scrolls up (a move under 8 px is ignored, so small bounces do not flicker it). CSS turns it into `transform: translateY(-100%)` on the compositor (none under reduced motion), and a hidden header is `inert`. The header stays while the menu is open or it holds focus. Sticky elements (`panel`, `railSticky`, `CompareBar`, `ScrollRow.head`) keep constant `top` values and never move or resize when the header hides or shows. Prove a change with a per-frame record of the header's bottom and `panel`'s top.

## Text columns

"Tukar kolom" in `CompareBar` is a plain link to the swapped `?v=` of the same `bandingkan/` address (`noscroll`, handled by the router); the two text columns change places at once, with no glide, no measuring and no delay (decision 0043, amended 2026-12-15). Focus stays on the link.
