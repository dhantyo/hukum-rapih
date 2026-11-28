# 0030 Typed PDFs from peraturan.go.id, through free Indonesian proxies, for OCR'd texts

Date: 2026-11-28 · Decided by: the operator; change by Claude

## What

- For a law whose text was read with OCR from BPK's scan, `hukum-rapih typed-pdfs <jenis>`
  (`typed_pdfs` in `pipeline/src/hukum_rapih/sources/peraturan_go_id.py`) downloads the law's
  PDFs from peraturan.go.id: every one the law's page `/id/<jenis>-no-<nomor>-tahun-<tahun>`
  links, and every one its record (`source_pdf_url`, `other_sources`) or the manifest names.
- The site splits most laws from 2009 to 2022 into a body (`…bt.pdf`), a Penjelasan (`…pjl.pdf`) and
  Lampiran (`…lamp.pdf`, `…lmp1.pdf`; `docs/sources.md`). The files are read as one text in
  the order their names give (`reading_order`: body, Penjelasan, Lampiran by number), joined as
  in decision 0023. When the names give no order (a name with another ending, two bodies), the
  text is left alone and the outcome is `unclear`.
- The files are used only when each one's sha256 is the one the manifest recorded for that URL
  (when it records one) and each one's own text layer is not empty (`TYPED_CHARS_PER_PAGE`; a
  scan gains nothing, and one scan in the set leaves the law as it is). They are then converted
  with `convert_pdf`, so the self-check gate (decision 0026) decides whether their text replaces
  the OCR'd one.
- Each law's outcome is kept on its record as `typed_pdf` (`TypedPdf` in `records.py`): replaced,
  kept, scan, differs, no_pdf, unclear, with the `files` read. A scan, another file, a page with
  no PDF and names with no order are not looked at again; the rest are looked at again once
  `PARSER_REDO_BELOW` passes the look's parser. A `kept` look with no `files` read the first file
  only, before the files were joined (run 46150453977: UU 10/2014's body gave 458 words against
  the stored 12,137), and is looked at again (`wants_typed_pdf`). A law the site could not be
  reached for has no `typed_pdf` and is tried on the next run.
- The BPK import leaves a typed text from peraturan.go.id alone when the record has a
  `typed_pdf` (`text_current` in `sources/peraturan_bpk.py`): BPK's PDF of such a law is the scan
  it replaced. A text from the earlier peraturan.go.id import has none and still goes to BPK's
  PDF.
- The site answers Indonesian IPs only, so requests go through free Indonesian proxies
  (`sources/proxies.py`): ProxyScrape's free list, each proxy tested against the site in
  parallel, then the working ones fastest first.
- Safeguards: TLS is always verified; only public GETs are sent; at most `TRIES` proxies per
  request, `DELAY` apart, the wait doubling after each failure up to `BACKOFF_MAX`; the run
  stops after `BLOCKED_IN_A_ROW` answers of 403 or 429 in a row. `typed-pdfs.yml` runs by hand
  only, in the `import-peraturan` concurrency group, with `only` for a sample and `years` for a
  range of years (`--years 2010-2019`).

## Why

333 UU and 6 Perppu texts were read with OCR (`versions[].ocr: true`, 2026-11-28) and carry its
misreads. peraturan.go.id has typed PDFs of some of these laws: in probe run 46144501940
(2026-11-28), 63 of 228 listed proxies reached the site, and of the 12 PDFs it downloaded, 11
had a text layer, 8 of them for laws whose BPK text was OCR'd; all 12 had the sha256 recorded on
2026-11-20 and 21. The operator chose free proxies over a paid Indonesian proxy or VPN.

## What we gave up

- Free proxies are run by strangers. TLS stops them from changing what we receive, and the
  sha256 check covers the files we recorded, but they see which public pages we read, and a run
  depends on how many of them work that day.
- Requests come from many IPs, which looks more like scraping than one client does. The
  spacing, back-off and the stop on refusals keep the load at one client's.
- A typed text from peraturan.go.id is redone only by `typed-pdfs`, not by the BPK import.
