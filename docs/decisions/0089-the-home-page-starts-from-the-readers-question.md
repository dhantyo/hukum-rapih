# 0089 The home page starts from the reader's question

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

- **Search as people write it.** A citation in any form ("PP 35 tahun 2021", "Undang-Undang Nomor 13
  Tahun 2003 tentang Ketenagakerjaan") puts the law it names first, in force or not (`isCited` in
  `web/src/lib/search-query.ts`). "pasal 27 ayat (3) uu ite" finds the pasal.
- **Status on every result.** A full-text result says whether its law is in force, as a row of the
  Peraturan list does, and laws in force come first (extends decision 0088).
- **Examples and problems.** The home page offers eight everyday problems. They stand
  nowhere else, and there are no example searches to click (decision 0097).
  A problem is only a search with "Berlaku" chosen: the site does not say which law applies to a case.
- **Newest by date.** "Peraturan terbaru" lists the laws last enacted (`latest` in
  `listings/overview.json`), with what each amends or repeals. `recent`, by year and number, still
  opens the Peraturan list.
- **One kind of box.** Problems and newest laws are the same outlined boxes, each one link (2026-12-27; laws were rows of
  blue titles; since 2026-12-28 the title in a law's box is a blue, underlined link again). A very long title is cut after four lines there.
- **Three sections in one window.** The home page shows four of the eight `latest` laws, in one row, so that the
  problems, the newest laws and the bills stand together in a laptop's window without scrolling (2026-12-27).
- **Bills first, as a banner.** A bill stands above the problems over the whole width, inverted, and says "Sedang panas
  dibahas"; its status is "Sedang dibahas" everywhere else. A bill can still change, and there are few of them (2026-12-27,
  a banner since 2026-12-28, asked by the operator, who also tried the bill and the laws in one row). Its cost: the
  problems, which most readers come for, start lower, more on a phone.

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
