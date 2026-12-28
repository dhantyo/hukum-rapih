# 0104 Each column of the Peraturan list has a search

Date: 2026-12-28 · Decided by: the operator (asked for a search in each column, over column names alone); change by Claude

## What

- Over the list stand the names of its columns, each with a search: text for Nomor and Judul, the status picker for Status.
- The list narrows while the reader types, with the counts of the kinds of law and the years on offer. What was looked for
  is marked in its column, stands in the address (`?nomor=`, `?judul=`) and is cleared by "Hapus filter".
- In Nomor a bare number is a whole number or a year: "27" does not list 270. "uu 27", "27/2026" and "PP 27 tahun 2012" work.
- In Judul each word may be the start of a word of the title or the short name, in any order, as in the header's search.
- Tahun, which has no column, stands on the title's line with the count and "Hapus filter", over the status.
- The headings for each year are gone: the number of a law has its year, and the heads of the columns stand on the rows.
- A search by words (`?q=`) has no such fields, and Status stands beside Tahun there: its full-text results have no columns.

## Why

A lawyer who knows part of a citation, or a word of the title, had to leave the list for the header's search, which ranks its
results and looks in the full text too.

## Cost

- The page has text fields beside the header's search, which decision 0098 made the only one. They only narrow the list in
  view: they never look in the full text, and allow no typing errors.
- The list starts lower on a phone, where the title's field has its own line.
- Nothing marks where a year ends but the numbers themselves.
- On a tablet and a phone the pickers scroll away with the page; only the kinds of law stay.
