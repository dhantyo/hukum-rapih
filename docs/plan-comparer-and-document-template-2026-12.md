# One comparer and one page template (plan, 2026-12-09)

Status: planned, not started. Decision 0038 made one address per law; 0017 made one comparer for laws and merged texts; 0042 made JavaScript required. This plan finishes the job for bills and other jenis. Paths are under `web/src/` unless noted. Read `web/docs/comparer.md` and `web/docs/document-pages.md` first.

## Where the two comparers differ

| | Laws and merged texts | Bills (RUU) |
|---|---|---|
| Published data | `collections/<slug>/comparisons/` pair files hold only the changed pasal (`lib/pair-records.ts`) | `drafts/<slug>/comparisons/<pair>.json` hold every row, with counts (`server/records/draft-comparison.ts`) |
| Pairing | by pasal number in the web (`lib/compare.ts`) | by content (TF-IDF), done in the pipeline (decision 0006) |
| Rendering | `PasalBlock` and `CompareBar` (`components/compare-block.tsx`, `compare-bar.tsx`) | `SynopsisRow` with its own grid (`components/synopsis-row.tsx`, `styles/synopsis.ts`) |
| Address | `?v=a,b` on the law's address | the route `/ruu/:slug/beda/:pair` |
| Controls | the compare bar | one toggle for unchanged rows |

A bill genuinely differs in these ways, and a shared comparer must still show them: a pasal is identified by an eId pair, not a number; it can be renumbered, moved or matched with low similarity; a split pasal points to a counterpart elsewhere; each version has its own provenance and stage; there is no merged text. The rest is accidental: piece rendering, mark wording and colours, the phone layout, version naming, the page chrome and the separate route.

## Target

- One row type (`ComparedPasal`: key, a label per side, before and after state, `status: Change`, flags for renumbered, moved and weak, chapter, lines with optional refs). Two adapters build it, one for law pairs and one for draft pairs; `compareColumns` then runs on it. `Change` is in `lib/change.ts`.
- One component, drawing through `PasalBlock` and `CompareBar`. Bills are capped at two columns until the pipeline writes both eIds on every row.
- One address model for comparing. `/ruu/:slug/beda/:pair` is deleted, with no redirect.
- One document page (`DocumentPage`) fed by a view per document, with the jenis as data. `DocLayout` stays as the frame.
- Routes: laws at `/:jenis/:nomor/:tahun[/:versi]`, with the jenis from a list (`SITE_JENIS`). `/uu/11/2008/` keeps its address. Bills stay at `/ruu/:slug` because they are keyed by slug.

## Build order

Each step is buildable and checked by tests, `tsc` and a browser pass.

1. The row type and the law adapter; `compareColumns` reads it. No output change.
2. The draft adapter, with a test that row and count totals match the published `counts`.
3. `PasalBlock` draws side labels, tags, refs, a struck renumbered line number and chapter dividers when the fields are present.
4. The draft comparison renders through the shared list inside `DocLayout`; delete `synopsis-row.tsx`, `styles/synopsis.ts` and the unchanged-rows toggle. Output changes on purpose.
5. The browser can fetch draft pair files (`comparisonFilePath` in `lib/schemas.ts`, `server/middleware/release-data.ts`).
6. Bill pages take `?v=`; delete the `beda` route and its helpers. Output changes on purpose.
7. `DocumentPage` and the view builders for law, merged and bill pages.
8. `/ruu/:slug/` shows the newest text, with stages and documents in the panel.
9. `/:jenis/...` routes with a one-item jenis list; delete `law-version.tsx`.
10. After the pipeline writes more jenis: extend the list and the path schemas.

## Pipeline work

- A `label` (and `cite`) on each draft document, so the web's `draftVersionName` can go.
- Both eIds on every draft row, for more than two bill columns and for placing bill rows in a text.
- Writing laws of other jenis: `export_laws` writes `uu` only (`corpus/laws.py`) and the catalog hard-codes `/uu/` (`corpus/catalog.py`). This blocks Perppu, PP and Perda. Ask before adding a regulation type (`AGENTS.md`).

## Ideas not yet decided

- Compare on its own address, such as `/uu/11/2008/bandingkan/?v=a,b`, with the page a prerendered shell and the comparison fetched in the browser behind a loading boundary. The law page then never reads `?v` and the hydration gate in `lib/after-hydration.ts` goes. The cost: a comparison would no longer be placed inside the law's own text (`placeInText`) but listed, as merged texts are now.
- Whether bill rows use the comparer's icons and one legend instead of status pills; whether a renumbered but unchanged pasal shows as a row; whether `?v=` on a bill is prerendered for the default pair (a bill pair file is about 178 KB, a risk on the Worker's CPU limit).
- The server-component law text keeps its comparison reading the full text from `getLawText`; any comparer change must keep that path.
