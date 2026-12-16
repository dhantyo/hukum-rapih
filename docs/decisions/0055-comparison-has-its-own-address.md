# 0055 A comparison has its own address

Date: 2026-12-15 · Decided by: the operator; change by Claude

Supersedes the comparison and hydration-gate parts of [0042](0042-javascript-is-required.md), the
address of [0043](0043-compare-two-versions.md) (`?v=` on the reading page; no `v` as "not
asked") and the "One address" and "default pair is not prerendered" lines of
[0045](0045-one-comparer-for-bills.md).

## What

- **Address.** `/<jenis>/<nomor>/<tahun>/bandingkan/?v=a,b` for a law and `/ruu/<slug>/bandingkan/?v=a,b`
  for a bill (`COMPARE_SEGMENT`, `lawCompareUrl` and `draftCompareUrl` in `lib/schemas.ts` and
  `lib/paths.ts`). `v` is read as in 0043 (two ids, left then right); an absent `v` is the first
  version against the latest. The reading routes (`routes/law.tsx`, `routes/draft.tsx`) never read `?v`.
- **Why `bandingkan`.** It is the word on the button and in the comparison's heading, so the address
  says what the page is. It cannot be mistaken for another segment: a law's version segment is `asli` or
  a date (`lawVersion`), its appendix route starts with `lampiran`, and a bill's documents are
  `ruu_...` ids. `publicDocumentPath` and the route order (the comparison route before the version
  route) are the only places that had to know it; `schemas.test.ts` and `paths.test.ts` hold the cases.
- **A shell, then the comparison.** `routes/law-compare.tsx` and `routes/draft-compare.tsx` are
  prerendered with the header, title block, version strip, the panel and a loading note, from the law,
  collection or bill record alone: no pair file. The comparison is a `clientOnly` component under a
  `Loading` boundary: the server and the hydrating client both render the shell, and the browser
  mounts the comparison once hydration is over, or at once on a client navigation. The shell and the
  comparison are the same `DocumentPage` with the comparing layout, so the title block and the text
  column do not move when the comparison arrives (decisions 0049 and 0050).
- **Gone.** The hydration gate for comparisons (`useHydratedSearch`, `withoutVersions`), the `?v`
  reads in `useLawComparison` and `useCollection`, the comparison placed in a law's own text
  (`placeInText`, the `merged` run, `LawComparison`, `compare-index.ts`), `wideColumns`, and the
  branch of `LawBody`, `ArticleSection`, `Fold` and `DocumentBody` that drew it. A law is comparable
  only where it has a merged text (`family.comparable`), so the comparison of a law's `asli/` text
  and of an amending law's own page has no address; their links go to the base law's comparison.
- **Links.** The Bandingkan button, the strip and "Tukar kolom", the related blocks, search results,
  a pasal's "bandingkan" note, the crumbs and the title all use `lawCompareUrl` or `draftCompareUrl`.
  "Tutup" is a link to `../`.

## An old `?v=` on a reading page

It is ignored: the reader gets the reading page. A redirect would cost a Worker run for every page
view: with `assets.run_worker_first: false` an asset matches on the path alone and a Worker never
sees the query, and turning the Worker on first for all pages to catch one rare query is a price
paid by every visit. A client redirect would make the reading page read `?v` again, which this
decision removes. Links that carried `?v=` were shared by people, not crawled, and the comparison is
one click away on the page.

## Prerendered or Worker

Both new routes are prerendered (the crawler reaches them by the links to them and `staticPagePath` lets them
through), because the shell needs no pair file. An address with `?v=` is served the same
shell and the browser builds the comparison from the published pair file (decision 0018), so the Worker
runs nothing for a comparison. The Worker still answers `readOnServer` when the browser has no release
to read from or the pair file is missing. Measured on 2026-12-15 (Node 26, `readDraftBillComparison`
for the 178 KB pair file of RUU Perampasan Aset, 102 rows): 55 to 80 ms of CPU for the first call in a
fresh process, 6 to 8 ms for later calls. That is a measure in Node, not on workerd; it is above the
free plan's 10 ms for a first call, which is why the route does not depend on it.

## What we gave up

- A link that carried `?v=` to a reading page no longer opens the comparison.
- A comparison of a law's own text or `asli/` page, and the in-text rendering of a pasal's change
  (the change removes about 1,240 lines from `web/` and adds about 600).
- The version strip of the shell has no chosen marks: they come from the two versions, which only the
  comparison knows.
