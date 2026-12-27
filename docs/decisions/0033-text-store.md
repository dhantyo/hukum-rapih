# 0033 The text of each archived PDF is read once and kept in data/sources/text

Date: 2026-12-10 · Decided by: the operator; change by Claude

## What

- `text-store.yml` reads every PDF that `frenicohansen/idn-dharmasastra-archive` maps for UU,
  Perppu, PP and Perpres, from archive.org, and keeps what `pdf/extract.read_pages` reads from
  it in `data/sources/text/`. One job per type, chained past GitHub's 6-hour limit; a daily
  schedule restarts a chain that stopped and picks up files the archive added.
- The layout is the archive's own: its mapping `data/mapping/<jenis>/<tahun>/<id>.yaml` has its
  text here as `<jenis>/<tahun>/<id>.txt`, with `<id>.yaml` beside it (`textstore.StoredText`:
  source, sha256, how it was read, quality, verdict). A regulation's second file is `<id>_2`, as
  there.
- Besides the archive's files, our records' BPK files that it lacks are read from the Hugging
  Face mirror (`record_files`), under ids made as the archive makes them; an id the archive uses
  is left to it. Their `.yaml` has no `archive_url`.
- For a copy the archive repaired before upload (`bpk_sha256`), BPK's own file is read from the
  Hugging Face mirror when it holds it with that hash (`original: mirror`), since our records
  hold BPK's bytes and the parser looks texts up by sha256; otherwise the repaired copy is read
  (`original: missing`). `reparse-bpk` takes that copy's text for BPK's file (`stored_pdf`),
  and its version records the copy's hash. The other way round, a record imported from the
  repaired copy (`fetched_from` names its archive.org URL) takes the stored text of BPK's own
  file (`stored_original`; 2026-12-24).
- The archive unpacks a zip BPK lists and maps each file in it to the zip's URL. For such a file
  `reparse-bpk` takes the one stored text that opens with the law's number and its Menimbang
  (`stored_body`; 2026-12-24: Perpres 54/2010, 56/2010, 5/2010).
- A Word file (the Perpres of 1959, PP 3/1945) is made a PDF by LibreOffice and read like one
  (`pdf/word.py`; 2026-12-24).
- The `.txt` holds every printed line of every page, one per line, each page closed by a line
  holding only a form feed (pdftotext's page break). Header and footer rows that `edges.py`
  finds on scanned pages stay in the text; the `.yaml` lists them, so `textstore.lines_of` gives the
  parser exactly what `page_lines` gives it from the PDF, its statistics included.
- Each file is judged by the share of its words that our typed texts or Hunspell know:
  `ok`, `poor` (under `POOR`, a page under `PAGE_KNOWN`, or a page with a picture and no text),
  `bad` (under `BAD`, or no text), `map` (mostly map sheets, whose labels are not judged:
  decision 0035) or `failed` (not read in `FILE_MINUTES`, or not readable; no `.txt`). The thresholds are constants in `textstore.py`. A page under `PAGE_KNOWN` whose words
  one of the Hunspell dictionaries in `LANGUAGES` (Dutch, Portuguese, French, Spanish, German,
  Czech) brings to `PAGE_KNOWN` is in that language, not poorly read (`quality.languages`): the
  Lampiran of a treaty, a colonial tariff list. Chinese is known by its script (decision 0035);
  numbers, look-alike letters and abbreviations in capitals count as read (decision 0036). A text judged by an older `JUDGE_VERSION` is
  judged again from its stored pages, with no download.
- Progress is on GitHub, readable from the phone app (`textstore_report.py`): the open issue
  labelled `text-store` (its body is rewritten after every batch with each type's progress and
  the files to read again, worst first; a comment when every file of a type is read) and
  `data/sources/text/<jenis>/INDEX.md`, every stored file by year with its verdict.
  `hukum-rapih text-store --report` prints the same page.
- The parser reads a PDF's pages from the store when it holds a current text of the same bytes
  (same sha256, `EXTRACT_VERSION`, OCR call and engine; `textstore.stored_lines` in
  `parse_pdf`), so an import neither extracts nor OCRs a stored PDF again. `reparse-bpk`
  does not even download a law whose files the store all holds by the sha256 recorded at
  import: it hands the parser `textstore.StoredPdf`s, known by their hash alone.
  `$HUKUM_RAPIH_TEXT_STORE` names another store, `off` none (the tests).
- A file is read again when its bytes, `EXTRACT_VERSION` (`pdf/extract.py`) or
  `OCR_CACHE_VERSION` change, or when it was read by the fallback OCR engine; a failed file only
  when asked (`retry_failed`) or when `EXTRACT_VERSION` changes.

- The lines of a slanted scan follow its slant (`pdf/slant.py`, found from where the pieces of print
  stand). `EXTRACT_VERSION` was not bumped for it (2026-12-27): it changes few pages, so their files
  are read again by name (`text-store --only`). A file with Lampiran tables then needs
  `lampiran-tables.yml` as well: its tables name the rows they stand for.

## Why

The PDFs are not kept (decision 0014), and the raw OCR is kept only in GitHub's Actions cache,
which drops what is not used for 7 days and holds at most 10 GB. So each parser change meant
downloading every PDF again (BPK behind Cloudflare, or proxies for peraturan.go.id) and OCR'ing
every scan again, the slowest step. The parser's work starts from `page_lines`; keeping that
step's output makes a reparse a local run over text. The archive's layout is followed so a
stored text and its archive.org copy are found by the same id.

## What we gave up

- The repository grows by the text of 8,282 PDFs: 1.2 KB a page and 20 KB a file on 63 sample
  PDFs (2026-12-10), about 160 MB in all if the sample is typical (it left out files over
  12 MB). Git stores text compressed.
- A change below `read_pages` (how words become rows, `edges.py`, the OCR engine) still needs
  the PDFs: bumping `EXTRACT_VERSION` or `OCR_CACHE_VERSION` reads every affected file again.
- Our records' PDFs that the archive lacks are read only when the Hugging Face mirror holds them
  (84 of 95, 2026-12-10, most of them Perppu); the rest (the UUD 1945 and its amendments,
  Keppres 150/1959, 3 Perppu, UU 19/2003's second file) are read at import as before. Perda are
  left out (phase 3, `docs/BRIEF.md`).
- The stored text is machine-read source material for the parser, never served as the law.
  Supersedes decision 0014's "parsed and discarded" for the text, not for the PDFs.

## Next

Pages of `poor` and `bad` texts go to the agent routine with their picture: decision 0034.
