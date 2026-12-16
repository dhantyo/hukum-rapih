# 0047 Perppu is published as a second jenis

Date: 2026-12-15 · Decided by: the operator (Perppu only); change by Claude

Step 10 of the plan for one comparer and one page template (decisions 0045 and 0046). The operator allowed one new
type, Perppu (Peraturan Pemerintah Pengganti Undang-Undang). UUD, Keppres, PP and Perda are not
added. Builds on [0046](0046-one-document-page.md).

## What

- **One list in the pipeline.** `SITE_TYPES` (`corpus/regulations.py`) is the list of types the site
  has pages for; `PAGE_TYPES` is gone. `export_laws`, the catalog, the listing, the path check
  (`LAW_PATH`) and `Regulations.page_of_work` (the links in a Pembukaan) all read it.
- **No hard-coded `uu`.** The catalog finds the written pages under `laws/*/*/*/index.json`
  (`_written_paths`); a Perppu's address is `/perppu/<nomor>/<tahun>/` from `Regulation.path`.
  `SearchRecords.add_law` takes the law's type as the `jenis` filter value, so `jenis=perppu`
  works in `/peraturan/` and in the index.
- **The web lists it once.** `SITE_JENIS` has `perppu`; `JENIS` has its label, "Peraturan Pemerintah
  Pengganti Undang-Undang" (the form the title in `data/` prints, and the name in `JENIS` of
  `regulations.py`), and its citation word "Perppu" (the form of `short_cite`). The path schemas,
  the route filter, the `/peraturan/` options, the crumbs and the links follow from the table. The
  prerender's tolerance of missing `/perppu/` pages in `vite.config.ts` is removed: a Perppu page
  that does not render now fails the build.
- **Relations come from the records.** A Perppu page shows what its record says: `revoked_by`
  (as for a UU), `amends` and `amended_by`, and, new in `_relations`, `enacted_by` as "ditetapkan
  menjadi undang-undang dengan UU 6/2023". Nothing is added or derived; a Perppu with no relation
  shows none. Collections are built from the same relationships, so a Perppu that is a base law or
  an amendment sits in its collection as a UU does.
- **A citation names its jenis.** A number and a year do not tell a UU from a Perppu (123 pairs of
  `data/` have both, 2026-12). `parseCite` (`lib/search-query.ts`) reads a leading "uu", "perppu" or
  the full name, built from the `JENIS` table; `shortcutMatches` then goes only to that jenis.
  With no word it goes to every law with the number and year.

## Why

The pipeline already read Perppu (relations, collections, texts) and the catalog already listed
them with paths to pages nobody had written. Writing the pages is the smaller change than
leaving a catalog that points to nothing, and 163 of 170 Perppu have a text.

## Measured

A local export on 2026-12-15 wrote 170 Perppu pages (the 170 records) and 1,930 UU pages. 163 Perppu
have a text; 7 show "Teks belum tersedia": five have no PDF read yet (Perppu 3/1950, 4/1950, 5/1950,
6/1950 and 1/1968) and two are scans the parser reads as image only (Perppu 12/1960, 4/1962). No
Perppu with a text failed the export.

## What stays out

- PP, Perpres and Perda; ministry rules. Each needs the operator's go and its own decision.
- No wording of a Perppu's title or status is changed in `web/` (decision 0040). The status a
  record carries (`berlaku`, `tidak_berlaku`) is shown as for a UU.
- The merged text and comparer need nothing new: they read a collection's `history`, which a Perppu
  record has only when something amended it (1 of 170).

## What we gave up

- `/peraturan/?jenis=perppu` and a UU share every filter and sort; there is no separate list.
- The `_not_imported` note "Perppu belum kami impor" is gone: a missing Perppu now reads as any
  other law named in the data but not in the corpus.
