# 0054: No toggles to hide a part of the law text

Date: 2026-12-15. Status: accepted.

## Decision

The settings popover (the gear) offers theme, font and size. It no longer offers to hide Pembukaan, Batang tubuh, Penutup or Penjelasan.

- The `parts` preferences (`hb-part-*`, `hb-penjelasan`) and their `data-*` attributes are gone from `web/src/lib/reading-preferences.ts`.
- The `NO_*` hide rules in `law-body.tsx`, `law-toc.tsx` and `explanation-sections.tsx` are gone.
- `ReaderViewContext` (`lib/reader-view.ts`) existed only to tell the gear which parts a page had; it is gone, and so is the `text` prop of `DocLayout` and `ReadingSettings`.
- The font and size choices show only on a page that shows a law's or a bill document's text, read or compared (`showsText` in `lib/paths.ts`). 2026-12-16: first they showed on every page, but on the home page, the list and the about page they change nothing there. Theme shows everywhere.

## Why

One screen rarely needs a part hidden, and each part already folds (Pembukaan starts closed). The toggles cost a context, a prop through three components, four preferences and four hide rules. Simplicity: remove what a fold already does.

A reader who stored a hide value keeps stale `hb-part-*` entries in local storage. Nothing reads them.
