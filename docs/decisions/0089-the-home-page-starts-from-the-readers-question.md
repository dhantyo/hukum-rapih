# 0089 The home page starts from the reader's question

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

- **Search as people write it.** A citation in any form ("PP 35 tahun 2021", "Undang-Undang Nomor 13
  Tahun 2003 tentang Ketenagakerjaan") puts the law it names first, in force or not (`isCited` in
  `web/src/lib/search-query.ts`). "pasal 27 ayat (3) uu ite" finds the pasal.
- **Status on every result.** A full-text result says whether its law is in force, as a row of the
  Peraturan list does, and laws in force come first (extends decision 0088).
- **Examples and problems.** The home page offers four example searches and eight everyday problems.
  A problem is only a search with "Berlaku" chosen: the site does not say which law applies to a case.
- **Newest by date.** "Peraturan terbaru" lists the laws last enacted (`latest` in
  `listings/overview.json`), with what each amends or repeals. `recent`, by year and number, still
  opens the Peraturan list.

## Why

Walking through the site as a citizen and as a lawyer, "PP 35 tahun 2021" found nothing, "tilang tidak
pakai helm" led to a repealed law with no warning, and UU 27/2026, the newest law, was missing from the
home page because the list went by number.

## Cost

- A query in the full text runs a second search to learn which results are in force, skipped above
  `STATUS_LIMIT` results.
- The problems are a hand-kept list (`PROBLEMS` in `web/src/routes/home.tsx`). Each was checked to lead
  to a fitting law first; check again when one is added.
- Everyday words ("pinjol", "dipecat") still find nothing useful. That needs a reviewed word list.
