# Motion

The header that follows the scroll, the "Ke atas" button, and the comparer's two text columns that trade places. Source paths (`routes/`, `components/`, `lib/`, `styles/`, `server/`, `app.tsx`, `document.tsx`) are under `web/src/`; other paths are relative to `web/`.

## The header that follows the scroll

`<header>` in `site-header.tsx` is `position: sticky; top: 0` at every width. Below `960 px`, `followHeader` (`lib/header-follow.ts`, tested in `header-follow.test.ts`) writes one attribute, `data-hidden`, on `<header>` alone, never on `<html>`: set while the page scrolls down past the header's height, cleared when it scrolls up (a move under 8 px is ignored, so small bounces do not flicker it). CSS turns it into `transform: translateY(-100%)` on the compositor (none under reduced motion), and a hidden header is `inert`. The header stays while the menu is open or it holds focus. Sticky elements (`panel`, `railSticky`, `CompareBar`, `ScrollRow.head`) keep constant `top` values and never move or resize when the header hides or shows. The one exception is `RegulationFilters` (decision 0095), whose `top` follows the header by `:has(header[data-hidden])`: it holds controls the header would cover, on a page of at most 50 rows. Prove a change with a per-frame record of the header's bottom and `panel`'s top.

## The "Ke atas" button

`ScrollTopButton` (`components/scroll-top-button.tsx`) is rendered once in the shell (`app.tsx`) and only after hydration (`useHydrated`), so the prerendered HTML does not change. `watchScrollTop` (`lib/scroll-top.ts`, threshold `showsScrollTop`, tested in `scroll-top.test.ts`) uses a passive scroll listener like `followHeader`, only at the widths where the header follows the scroll (`media.tablet`, 960 px and below; above it the button is `display: none` and no listener is attached), reads only `scrollY` and `innerHeight`, and writes one signal when the answer flips: shown past one viewport, hidden again within half a viewport of the top. The button fades and slides on `opacity` and `transform` only (none under reduced motion) and is `inert` while hidden. It is a plain `<button>` with `button.base`: ui-sdk's Button adds only pending state for async actions, which a click that scrolls does not have. It is fixed at the bottom end, clear of the drawer's tab (start edge, middle), `CompareBar` and the header (top) and the scroll area's bar (bottom edge, 0.6rem); the drawer's backdrop covers it. A click scrolls to the top (at once under reduced motion) and focuses `#main`, the skip link's target.

## Text columns

"Tukar kolom" in `CompareBar` is a plain link to the swapped `?v=` of the same `bandingkan/` address (`noscroll`, handled by the router); the two text columns change places at once, with no glide, no measuring and no delay (decision 0043, amended 2026-12-15). Focus stays on the link.
