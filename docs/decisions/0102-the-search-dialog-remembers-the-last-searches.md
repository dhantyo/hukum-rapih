# 0102 The search dialog remembers the last searches

Date: 2026-12-27 · Decided by: the operator (asked for a history that can be reopened, with a new-tab icon); change by Claude

## What

- With nothing typed, the dialog lists "Pencarian terakhir": the last five things opened from it,
  newest first. A search for words is kept as those words with its filters, a law or a pasal by its name.
- A row opens it again; the icon at its right opens it in a new tab and leaves the dialog open.
- What else the empty dialog offers is decision 0103.
- "Hapus riwayat" clears the list at once.
- The list stays in the reader's browser (`localStorage`, `web/src/lib/search-history.ts`). It is never sent to a server.
  Searches begun elsewhere, such as the problems on the home page, are not kept.

## Why

Reading the law goes back and forth between a few laws, and each return meant typing the search again.

## Cost

- Anyone who uses the same browser sees the last searches, which can be private ("kekerasan dalam rumah tangga").
  "Hapus riwayat" stands beside the list for that reason.
- With nothing typed, Enter opens the last search.
- The new-tab links stand inside the list of options, where screen readers expect only options. They are reached with Tab.
