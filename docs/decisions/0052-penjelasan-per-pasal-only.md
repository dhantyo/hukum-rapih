# 0052 Penjelasan per pasal only, without "Cukup jelas."

Date: 2026-12-15 · Decided by: the operator

Supersedes the Penjelasan placement choice (`Di akhir / Per pasal / Sembunyi`) and the `Tampilkan "Cukup jelas"` toggle of [0009](0009-law-view-asli-modern.md) and [0048](0048-one-reading-look.md).

## What

- **Matched entries render inline under their pasal.** `splitExplanations` (`web/src/lib/explanations.ts`) matches Penjelasan `article` nodes against body `anchors` during render and attaches them inside `ArticleSection` (`web/src/components/article-section.tsx`, `web/src/components/document-nodes.tsx`). Penjelasan Umum (`I. UMUM`) and any unmatched entries stay under `#penjelasan` at the end (`web/src/components/law-body.tsx`), with empty `PASAL DEMI PASAL` / `PENJELASAN` wrappers omitted.
- **No runtime DOM moving.** `web/src/lib/law-text-preferences.ts` (`placeExplanations`, `data-pj-for`, `data-pj-home`) and the `[data-penjelasan="pasal"]` StyleX rules in `web/src/components/explanation-sections.tsx` are removed.
- **"Cukup jelas." is always omitted.** `splitExplanations` skips entries where `cukupJelas` (`web/src/lib/display.ts`) is true, removing the `cukupJelas` preference (`hb-cj`, `data-cj`) and its CSS rule.
- **One Show / Hide part toggle (removed by decision 0054).** `parts.penjelasan` (`hb-penjelasan`, `data-penjelasan`, `"show" | "hide"` in `web/src/lib/reading-preferences.ts`) moves into the `Bagian` checkboxes alongside `Pembukaan`, `Batang tubuh`, and `Penutup` (`web/src/components/reading-settings.tsx`).

## Why

Moving Penjelasan entries in the DOM after hydration required hidden placeholder spans, fragile selector coupling into `details > [id$='-c']`, dual StyleX modes across every entry, and extra settings UI — while defaulting to the end left readers scrolling away from the pasal they were reading. Rendering matched entries inline on the server eliminates the client DOM mutation and removes `"Cukup jelas."` noise without shipping hidden elements.

## Given up

A reader who wants all Penjelasan entries collected together at the bottom of the law, or who wants `"Cukup jelas."` placeholders shown verbatim, no longer has a setting for either; the underlying corpus JSON in `data/` and exported releases are unchanged. Existing `hb-penjelasan` values (`"akhir"`, `"pasal"`, `"sembunyi"`) and `hb-cj` in browser `localStorage` are ignored and reset to `"show"`.
