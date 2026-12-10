# 0035 The text store's judge leaves map sheets out, knows Czech and Chinese, and OCRs broken text layers

Date: 2026-12-10 · Decided by: the operator (sort out the bad Perpres); change by Claude

## What

Three changes to how the text store (decision 0033) judges and reads a file. `JUDGE_VERSION`
3: the next `text-store.yml` run judges every stored text again, with no download.

- **Map sheets.** A page with at least `MAP_MARKS` map marks (`BT`/`BB`/`LU`/`LS` coordinates,
  `LEMBAR :`, `INDEKS PETA`, `SUMBER PETA`, a scale) whose words are too few to judge
  (`MIN_WORDS`) or under `PAGE_KNOWN` known is a map sheet (`quality.maps`). Its words are left
  out of the share of known words. A text whose pages with text are at least `MAP_SHARE` map
  sheets gets the verdict `map` (🗺️ on the progress page). It is not listed to read again, and
  the agent routine's queue (decision 0034) does not take it. A boundary article that gives
  coordinates in prose is mostly known words, so it is still judged.
- **Other languages.** Czech (`cs_CZ`) joins `LANGUAGES`. A page counts as being in a language
  only when that language's dictionary alone knows `OWN_KNOWN` of its words. Hunspell has no
  Chinese, so a page mostly in Han characters is Chinese by its script (`SCRIPTS`), and its words
  count as known.
- **Broken text layers.** `pdf/ocr_rules/broken-text-layers.yaml` lists PDFs, by sha256, whose
  text layer is there but cut apart. `read_pages` reads every page of a listed file with our OCR,
  as it reads a scan. A stored text of a listed file is not current until OCR has read all its
  pages, so the next run reads it again.

## Why

Of the 112 Perpres judged `bad` on 2026-12-10, 102 were map sheets. They are the Lampiran of
spatial plans for border areas and national parks (`perpres_66_2023_*`, `perpres_5_2023_*`,
`perpres_4_2023_*`, …). Their text is OCR'd map labels: grid codes (`La-031`), coordinates and
village names. No dictionary knows these labels, and a model reading the picture would only give
the same labels back. Of the rest:

- two were treaties in Czech and Chinese, read right (`perpres_67_2022_2`, `perpres_18_2019_3`);
- one is a law whose text layer is cut into tiles: `perpres_172_2014`, a Word file printed
  through PScript5, with words broken at the tile edges ("Kri teria Barang g khu usus").

Without `OWN_KNOWN`, Czech's dictionary took tables of Indonesian districts for Czech, because it
accepts fragments such as "kec" and "web" (`perpres_18_2020_4`, 28 pages). The rule also
showed that the previous version had taken 22 Indonesian pages for Portuguese, Dutch or French.
These were lists of villages, people's names, and words hyphenated across table cells
(`uu_116_2024` page 4, `pp_77_1998` page 6). Those 22 texts go from `ok` to `poor`, the same
kind of page decision 0034 sends to a model.

All 8,366 stored texts judged again with this version (2026-12-10):

| | ok | poor | bad | map |
|---|---:|---:|---:|---:|
| Before | 7,742 | 510 | 114 | |
| After | 7,735 | 469 | 19 | 143 |

## What we gave up

- Map labels are not judged, so a misread label goes unnoticed.
- A map sheet whose coordinates OCR mangled ("11000087 110/111019 T") is not recognised. Ten
  Perpres map files stay `bad`, among them `perpres_58_2014_2`, `perpres_55_2011_2` and
  `perpres_34_2015_4`.
- `perpres_92_2021_6` stays `bad`. Its Chinese text layer comes out as unrelated characters (a
  font without a usable encoding), and our OCR engines do not read Chinese.
- The list of broken text layers is kept by hand. A layer broken in a way nobody has noticed is
  still read as it is.
