# Motion

The header that follows the scroll, and the comparer's two text columns that trade places. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## The header that follows the scroll

`site-header.tsx` hands the header and its slot to `followHeader` (`lib/header-follow.ts`, rules in `lib/bar-scroll.ts`, tested in `bar-scroll.test.ts`): in its place at the top of the page, else slid away after scrolling past the header and brought back whole after scrolling up `REVEAL_DISTANCE` (48 px, hiding again after `HIDE_DISTANCE` 16 px so small bounces do not flicker it). The header and its slot have one fixed height per breakpoint (`size.header`), so nothing below the slot moves when the header leaves it. JS writes `data-mode` (`free`, `hidden`, `pinned`) and `data-slide` (only while out of flow, so `free` → `hidden` does not animate) on `<header>` alone, never on `<html>`; a hidden header is `inert`. Only `<header>` animates, via `transform: translateY(...)` on the compositor (none under reduced motion). Sticky elements (`panel`, `railSticky`, `where`, `CompareBar`, `ScrollRow.head`) keep constant `top` values and never move or resize when the header hides or shows. Prove a change with a per-frame record of the header's bottom and `panel`'s top.

## Text columns

"Tukar kolom" in `CompareBar` is a plain link to the swapped `?v=` (`noscroll`, handled by the router); the two text columns change places at once, with no glide, no measuring and no delay (decision 0043, amended 2026-12-15). Focus stays on the link.
