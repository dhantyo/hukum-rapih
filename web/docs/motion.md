# Motion

The header that follows the scroll, and the comparer's two text columns that trade places. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## The header that follows the scroll

On desktop (`> 960 px`, outside `media.tablet`), `<header>` in `site-header.tsx` stays `position: sticky; top: 0` in CSS alone (`slot` uses `display: contents`), with no scroll listener. Below `960 px`, `followHeader` (`lib/header-follow.ts`, rules in `lib/bar-scroll.ts`, tested in `bar-scroll.test.ts`) hides it on scroll down (`hidden`), reveals it whole after scrolling up `REVEAL_DISTANCE` (48 px, hiding again after `HIDE_DISTANCE` 16 px so small bounces do not flicker it), and lets it scroll in its `slot` (`free`) at the top of the page. JS writes `data-mode` (`free`, `hidden`, `pinned`) and `data-slide` (only while out of flow, so `free` → `hidden` does not animate) on `<header>` alone, never on `<html>`; a hidden header is `inert`. Only `<header>` animates, via `transform: translateY(...)` on the compositor (none under reduced motion). Sticky elements (`panel`, `railSticky`, `where`, `CompareBar`, `ScrollRow.head`) keep constant `top` values and never move or resize when the header hides or shows. Prove a change with a per-frame record of the header's bottom and `panel`'s top.

## Text columns

"Tukar kolom" in `CompareBar` is a plain link to the swapped `?v=` (`noscroll`, handled by the router); the two text columns change places at once, with no glide, no measuring and no delay (decision 0043, amended 2026-12-15). Focus stays on the link.
