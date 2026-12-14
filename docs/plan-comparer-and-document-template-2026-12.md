# One comparer and one page template (plan, 2026-12-09)

Status: phase 1 (steps 1 to 6, one comparer for bills, decision 0045), phase 2 (steps 7 to 9, one document page, decision 0046) and step 10 for Perppu (decision 0047) are done; PP and Perda still need the owner's go. Decision 0038 made one address per law; 0017 made one comparer for laws and merged texts; 0042 made JavaScript required; 0043 made every comparison two versions. This plan finishes the job for bills and other jenis. Paths are under `web/src/` unless noted. Read `web/docs/comparer.md` and `web/docs/document-pages.md` first.

## Where a bill differs from a law

| | Laws and merged texts | Bills (RUU) |
|---|---|---|
| Published data | `collections/<slug>/comparisons/` pair files hold only the changed pasal (`lib/pair-records.ts`) | `drafts/<slug>/comparisons/<pair>.json` hold every row, with counts (`draftPairFile` in `lib/pair-records.ts`) |
| Pairing | by pasal number in the web (`fromLawPair`) | by content (TF-IDF), done in the pipeline (decision 0006); `fromDraftPair` |
| Rendering | `PasalBlock`, `CompareBar`, `ComparisonList` (done for both) | the same |
| Address | `?v=a,b` on the law's address | `?v=a,b` on `/ruu/:slug/` (done; `/ruu/:slug/beda/:pair` is gone) |
| Controls | the compare bar | the same bar and "Yang berubah saja" |

A bill genuinely differs in these ways, and the shared comparer shows them: a pasal is identified by an eId pair, not a number; it can be renumbered, moved or matched with low similarity (`ComparedPasal` flags, `TAGS` in `lib/labels.ts`); a split pasal points to a counterpart elsewhere (`LineRef`); each version has its own provenance and stage; there is no merged text. What was accidental, and is gone: piece rendering, mark wording and colours, the phone layout, the page chrome and the separate route. Version naming is still `draftVersionName` (`lib/labels.ts`) until the pipeline writes a `label` and `cite` on each document.

## Target

- One row type (`ComparedPasal` in `lib/compared-pasal.ts`: key, a cell per column with its label, state and lines, `status: Change`, flags for renumbered, moved and weak, chapter, optional line refs). Two adapters build it, `fromLawPair` and `fromDraftPair`; `Change` is in `lib/change.ts`. Done.
- One component, drawing through `PasalBlock`, `CompareBar` and `ComparisonList`. Every comparison is two columns (decision 0043); more columns for bills would need both eIds on every row first. Done.
- One address model for comparing. `/ruu/:slug/beda/:pair` is deleted, with no redirect. Done.
- One document page (`DocumentPage`) fed by a view per document, with the jenis as data. `DocLayout` stays as the frame. Done.
- Routes: laws at `/:jenis/:nomor/:tahun[/:versi]`, with the jenis from a list (`SITE_JENIS`). `/uu/11/2008/` keeps its address. Bills stay at `/ruu/:slug` because they are keyed by slug. Done.

## Addresses

The jenis is part of a document's address and a filter on the list. The two never share a path.

| Kind | Address | Notes |
|---|---|---|
| The list and search | `/peraturan/?q=&jenis=&tahun=&status=&halaman=` | Filters are query params only (decision 0044). No `/peraturan/<jenis>/` or `/<jenis>/` list. |
| One law | `/:jenis/:nomor/:tahun[/:versi]` | The jenis is a path segment, taken from `SITE_JENIS`. |
| One bill | `/ruu/:slug/` | Keyed by slug, since a bill has no nomor or tahun. `/ruu/` alone is a 404. |

`?jenis=` takes the values of `SITE_JENIS` plus `ruu`, and one table gives each its label. Adding a jenis is then one entry in that table, plus the pipeline writing its pages.

## Build order

Each step is buildable and checked by tests, `tsc` and a browser pass.

1. The row type and the law adapter; `compareColumns` reads it. No output change. Done (`9d33e1199`) (the rendered law and merged-text comparisons were byte-identical).
2. The draft adapter, with a test that row and count totals match the published `counts`. Done (`1b404e914`).
3. `PasalBlock` draws side labels, tags, refs and a struck renumbered line number when the fields are present. Done (`be55e2621`). A BAB heading is not drawn by `PasalBlock` but is its own entry in the list (`ChapterDivider`), so it survives when its first pasal is in a hidden run of unchanged pasal.
4. The draft comparison renders through the shared list inside `DocLayout`; delete `synopsis-row.tsx`, `styles/synopsis.ts` and the unchanged-rows toggle. Output changes on purpose. Done (`0c183f5e2`); the deletions are in the commit of step 6, because the old route used them until its links moved.
5. The browser can fetch draft pair files (`comparisonFilePath` in `lib/schemas.ts`, `server/middleware/release-data.ts`). Done (`4f9bfb034`).
6. Bill pages take `?v=`; delete the `beda` route and its helpers. Output changes on purpose. Done (`699d513a2`). The `?v=` page came first (step 4's list needs an address), then step 5, then the deletion of the route and the links moving.
7. `DocumentPage` and the view builders for law, merged and bill pages. Done (`711cc2358` the view and builders, `75efd0f37` law and merged text through `DocumentPage`).
8. `/ruu/:slug/` shows the newest text, with stages and documents in the panel. Done (`4fd7ee238`, with the bill document page).
9. `/:jenis/...` routes with a one-item jenis list; delete `law-version.tsx`. Done (`740c4ae83`); the other hard-coded `/uu/` in `web/src` went through `SITE_JENIS`, `lawUrl` and `JENIS` in the same commit.
10. After the pipeline writes more jenis: extend the list and the path schemas. Done for Perppu (decision 0047); PP and Perda need the owner's go. Decision 0046 lists what else a new jenis changes in `web/`.

## Pipeline work

- A `label` (and `cite`) on each draft document, so the web's `draftVersionName` can go.
- Both eIds on every draft row, for placing bill rows in a text (and for more than two bill columns, which decision 0043 does not want for now). Today the web reads the eId of a row from its `anchor` (`<side>-<eId>`), to find the text of a pasal that did not change.
- Writing laws of other jenis: `export_laws` and the catalog read `SITE_TYPES` (`corpus/regulations.py`), which holds `uu` and `perppu` (decision 0047). PP and Perda are not yet in it; ask before adding a regulation type (`AGENTS.md`).

## Ideas not yet decided

- Compare on its own address, such as `/uu/11/2008/bandingkan/?v=a,b`, with the page a prerendered shell and the comparison fetched in the browser behind a loading boundary. The law page then never reads `?v` and the hydration gate in `lib/after-hydration.ts` goes. The cost: a comparison would no longer be placed inside the law's own text (`placeInText`) but listed, as merged texts and bills are now.
- Whether `?v=` on a bill is ever prerendered for the default pair. Decided no for now (decision 0045): a bill pair file holds every pasal of both documents, a risk on the Worker's CPU limit (not measured).
- The server-component law text keeps its comparison reading the full text from `getLawText`; any comparer change must keep that path.
