# 0093 Breadcrumbs on every page, by one rule

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

- Every page but the home page and the error pages opens with breadcrumbs, drawn by one component
  (`web/src/components/breadcrumbs.tsx`). They start at "Beranda" and end with the page itself, as text.
- They follow where a page stands on the site, not the way the reader came.

| Page | After "Beranda" |
|---|---|
| Peraturan, Topik, Tentang | the page's name |
| Search results | Peraturan › Pencarian |
| Topic | Topik › the topics above it › the topic |
| Law | Peraturan › year › law |
| A law's original text, dated version, comparison or Lampiran | Peraturan › year › law › that page |
| Bill | Peraturan › Sedang dibahas › bill |
| A bill's document or comparison | Peraturan › Sedang dibahas › bill › that page |

## Why

Only document and topic pages had breadcrumbs, and they did not agree. A law started at "Peraturan". A bill
started at "Sedang dibahas" and its documents at "RUU", two names for one list. A dated version and the original
text ended at the law's own name, so nothing led up to the law's address. A topic did not name itself.

## Cost

- One more line above the title on Peraturan, Topik and Tentang.
- On a phone a long trail takes two lines or more.
- A document page's text starts 24px higher: the space above its breadcrumbs is now that of every page.
