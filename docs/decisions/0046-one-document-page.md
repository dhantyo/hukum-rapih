# 0046 One document page for every jenis

Date: 2026-12-14 · Decided by: the operator; change by Claude

Finishes what [0017](0017-one-comparer.md) and [0045](0045-one-comparer-for-bills.md) started for the
comparer, now for the page around it. Supersedes the route part of [0038](0038-one-page-per-law.md)
(`/uu/:nomor/:tahun[/:versi]` and a second route file for the version): the reading and the strip of
0038 stay.

## What

- **One page.** `DocumentPage` (`components/document-page.tsx`) draws breadcrumbs, eyebrow, title,
  status line, version strip, side panel and body inside `DocLayout`, which stays the frame. The body
  is the text or the comparison (`components/document-body.tsx`).
- **One typed record.** `DocumentView` (`lib/document-view.ts`) holds everything the page shows. Three
  pure builders make it, each tested on a small fixture and each using no server call or published
  field of its own: `lawView` (a law's own text), `mergedView` (a merged text) and `billView` (a bill,
  or one of its documents). A page makes the view with `createMemo` and hands it to `DocumentPage`.
- **The jenis is data.** Its label, the root crumb and the path prefix are fields of the view (`Jenis`),
  read from the `JENIS` table in `lib/labels.ts` for a law and `BILL_JENIS` for a bill. No component
  branches on it.
- **A bill shows its newest text.** `/ruu/<slug>/` shows the text of the newest document with text, as
  a law's address shows its latest text; the stages and the documents sit in the side panel.
  `/ruu/<slug>/<doc>/` is still one document. `?v=a,b` compares as before. A bill with no document text
  keeps showing its stages and documents in the page.
- **One law route.** `/:jenis/:nomor/:tahun/:versi?` and the Lampiran route
  `/:jenis/:nomor/:tahun/lampiran/:nomorLampiran/:halaman?` take the jenis from `SITE_JENIS`
  (`lib/schemas.ts`) through the router's `matchFilters` (`lawRouteFilters`). `routes/law-version.tsx`
  is deleted. Every address of a law and of a merged text is the same as before.
- **No hard-coded `uu`.** The path schemas, `lawUrl`, `isLawHref`, `jenisOf`, the prerender filter,
  `REGULATION_JENIS` (the list plus `ruu`, a label from `JENIS`) and the stopwords of the search
  highlighter are derived from the list.

## Why

The law page, the merged text and the two bill pages were four sets of chrome that drifted: one status
row, one strip and one panel each. A builder per kind of document keeps what differs in data that a unit
test can read, and leaves one component to change. Fixing the jenis list in one place makes a new kind of
law a one-line change in `web/` once the pipeline writes it.

## What stays out

Decision [0047](0047-perppu-is-published.md) adds Perppu and the pipeline work below.

- No jenis but `uu` is added, and `pipeline/` is not touched. Writing other jenis is pipeline work
  (`corpus/laws.py` exports `uu` only; `corpus/catalog.py` hard-codes `/uu/`), and a new regulation type
  needs the owner's go.
- The Lampiran page still uses `DocLayout` directly, as it has no strip or status.
- The crumb of a bill's document keeps its literal "RUU" label next to the bill page's "Sedang dibahas":
  the inconsistency was there and is kept so the pages stay as printed until the owner picks one.

## Where a new jenis still needs a code change

Besides adding it to `SITE_JENIS` (the compiler then asks for its `JENIS` entry, a label and a cite):

- `lib/search-query.ts`: the parser reads `uu` or `undang undang` as a prefix and drops the jenis from
  the query. A second jenis needs a design first, because its number and year can collide with a UU's.
- `routes/home.tsx`: the example in the search placeholder names a UU.
- `vite.config.ts`: the prerender-failure tolerance names `/perppu/`; it ends on its own once `perppu`
  is in the list.
- The pipeline (`corpus/laws.py`, `corpus/catalog.py`), as above.

## What we gave up

- A request to `/<jenis>/...` for a jenis outside the list is a 404 from the router, not a redirect.
- `/ruu/<slug>/` no longer lists stages and documents in the page when the bill has text; they are in
  the panel, which is a drawer on a phone.
