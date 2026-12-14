# 0045 One comparer for bills

Date: 2026-12-14 · Decided by: the operator; change by Claude

Supersedes the layout part of [0006](0006-comparison-as-synopsis.md) ("comparison as synopsis": the
page, its rows, its status pills and its legend). Matching by content stays as 0006 made it.
Finishes what [0017](0017-one-comparer.md) left out ("the draft synopsis stays its own view") and
applies [0043](0043-compare-two-versions.md) (two columns) to bills.

## What

A bill's two documents compare through the comparer a law and a merged text use.

- **One row type.** `ComparedPasal` (`lib/compared-pasal.ts`) is what `PasalBlock` draws for every
  comparison. Two adapters make it: `fromLawPair` from a law's pair file (changed pasal only, paired
  by number in the web) and `fromDraftPair` from a bill's (every pasal, paired by content in the
  pipeline). A bill's row can be `same`, renumbered, moved or weak, carries the label each document
  gives the pasal, and points a line with no partner to its counterpart elsewhere. `CompareRow` and
  `mark` are gone.
- **One address.** `/ruu/<slug>/?v=a,b`, read by `selectColumns` and `useHydratedSearch`, built by
  the browser after hydration (decision 0042) from `/data/<release>/drafts/<slug>/comparisons/<pair>.json`
  (decision 0018). `/ruu/<slug>/beda/<pair>/` is deleted, with no redirect: it is a 404.
- **One list, one bar.** `ComparisonList` inside `DocLayout`, as the merged text does. The page
  without `?v=` is unchanged.
- **Unchanged pasal.** A pasal with the same words under the same number is not a row but part of a run
  of unchanged pasal (`UnchangedRun`), hidden by "Yang berubah saja". A pasal whose number changed but
  not its words is a row, tagged "nomor berubah" with the old number struck, so a reader sees it.
  Each BAB is a divider that stays when its first pasal is in a hidden run. The runs' text is the
  newer document's, read only when the pair has such pasal.
- **Marks.** The status pills and the legend of the synopsis give way to the comparer's marks
  (`MarkIcon`), its one `Legend` and the word of `STATUS`; "dipindah", "nomor berubah" and
  "kemiripan rendah" stay as tags (`TAGS` in `lib/labels.ts`).

## Why

Two views read the same kind of record and drifted apart: its own grid, pills, legend, phone layout,
page chrome and route. One row type removes the second renderer, the second address and the second
set of tests. A bill still differs in what it has to show (eId pairs, renumbering, moves, weak
matches, split pasal), and those are fields of the row, not a separate view.

## What we gave up

- The page of a comparison and its link; a shared `/ruu/<slug>/beda/<pair>/` now 404s.
- The synopsis' own phone layout: a comparison scrolls sideways under 960px, as a merged text does.
- A toggle for the pasal unchanged in words and number as rows ("Tampilkan juga pasal yang isi dan
  nomornya tidak berubah"): they are runs that open to their text.
- A bill compares two documents, not three or more; both eIds on every row and a `label` on each
  document are pipeline work still to do, so `draftVersionName` (`lib/labels.ts`) names a document.
- The default pair is not prerendered: a bill's pair file holds every pasal of both documents, and
  mapping it on the Worker is a risk for its CPU limit (not measured).
