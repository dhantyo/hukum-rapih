# 0063 The UUD 1945 gets a page

Date: 2026-12-19 · Decided by the owner; change by Claude

The UUD 1945 and its four amendments were in `data/` (decision 0027) but had no page, so the
links to them in 1,291 Pembukaan were dropped (`docs/research-dasar-hukum-2026-12.md`). The owner
asked for a page for the UUD; Perda stay out for now. Builds on [0047](0047-perppu-is-published.md).

## What

- **Two more site types.** `SITE_TYPES` (`corpus/regulations.py`) and `SITE_JENIS` (`lib/schemas.ts`)
  add `uud` and `uud-perubahan`, highest first on `/peraturan/` (UU 12/2011 Pasal 7).
- **The UUD's address has no number.** Its record's `number` is null, so its address is
  `/uud/1945/` (`Regulation.path`). An amendment keeps its order as its number:
  `/uud-perubahan/3/2001/`. The router has one law route with an optional number,
  `/:jenis/:nomor?/:tahun/...`; `lawRouteFilters` asks for digits in `nomor` and four digits in
  `tahun`, so `/uu/4/2009/` is never read as a year and a version. The web's `LAW_PATH`
  (`lib/schemas.ts`) accepts a missing number only for `NUMBERLESS_JENIS`; the pipeline's
  (`corpus/laws.py`) accepts it for any site type, since `Regulation.path` writes it only when the
  record's number is null.
- **Printed titles and citations.** A UUD record's `title` is printed in full in `data/`, so the page
  uses it as it is (`_TITLED`), not the generated "Undang-Undang Dasar Nomor … Tahun …". The
  citation is "UUD 1945" and "Perubahan Ketiga UUD 1945" (`_cite` in the pipeline, `citeLaw` on the
  web). The catalog lists a law with no subject under its title, and with an empty number, as it
  already does a draft.
- **A version dated only by its year has no page.** The first two amendments are dated 1999 and
  2000 in `data/`, no day. Their rows in the version strip and in the collection show the year and
  link the amending text, but have no `/uud/1945/<date>/` page (`has_page` in `corpus/versions.py`).
  No day is made up.
- **The header does not repeat itself.** When the line above the title says the same as the title
  (the UUD's printed title is both), only the title is shown (`DocLayout`).
- **Written pages are found by each law's own path.** `_written_paths` (`corpus/catalog.py`) used to
  look three folders deep (`uu/4/2009`); `uud/1945` is two, and a release without it counted as
  incomplete and dropped every collection from the catalog.

## Measured

A local export on 2026-12-19 wrote the 5 pages. 1,255 UU and 53 Perppu pages link to `/uud/1945/`
(the Pembukaan's "Pasal 5 ayat (1) … Undang-Undang Dasar …" now links each pasal to its anchor).
The UUD and Amendments 3 and 4 have a text; Amendments 1 and 2 show "Teks belum tersedia". None of
the five records has a `status`, so each page shows "Status tidak diketahui".

## What stays out

- A bare "Undang-Undang Dasar" with no year, the UUDS, the spelling variants and links to the version
  in force at the citing law's date: the other fixes of the research note, not built.
- No status is added to the UUD records; it comes from a source or not at all.
- Perda, PP, Perpres and Keppres.

## What we gave up

- One address shape. A law's address is `/<jenis>/<nomor>/<tahun>/` or, for the UUD alone,
  `/<jenis>/<tahun>/`; code that builds or reads one goes through `lawUrl`, `lawCite` and
  `Regulation.path`.
- The merged text at 1999 and 2000: those two versions can be read only through the amending text.
