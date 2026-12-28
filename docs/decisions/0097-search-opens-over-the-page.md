# 0097 Search opens over the page

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

The header's search field is now a button that opens a search dialog, also with ⌘K (Ctrl+K). It suggests
the pasal, laws and bills that match while the reader types.

- **A name opens, words search.** "UU ITE", "PP 35 tahun 2021" and "pasal 27 UU ITE" put that law or pasal
  first, so Enter opens it. Other words put the full-text search first, as Enter did before.
- **Status on every suggestion**, with laws in force first, as in the list (decision 0094).
- **It is the only search field**, on every page (decision 0098).
- On a phone the dialog fills the screen.

## Why

Reading a law often sends the reader to another one. The field gave no suggestion and always led to a
results page, even for a law named exactly.

## Cost

- The header no longer holds a form, so a search from it needs the page's scripts to have loaded.
- Opening the dialog loads the catalog and starts Pagefind, as focusing the field did.
- Suggestions and results are two views, the dialog and the Peraturan page. They share the ranking.
