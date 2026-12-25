# 0023 All files of a law are joined and parsed as one

Date: 2026-11-28 · Decided by: the operator; change by Claude

## What

When BPK lists several files for a law, all of them are joined in order and parsed as one text.
The parser finds the Penjelasan and the Lampiran in the text, as it does inside one PDF. Files
get no role.

- The order and the duplicates to skip come from the agent routine (decision 0022). File names
  with page ranges ("Hal. 1-150", "(i-409)") may be ordered by a script.
- A file boundary is a hard break: no line joins across it.
- The joined text must open with the law's front matter and its pasal must run on across each
  joint; otherwise the record is flagged and the stored text stays.
- `pipeline/scripts/order_by_name.py` writes the order where BPK's file names settle it
  (2026-12-25: 432 PP and Perpres): the law's own files, then the others by the number in their
  names, or as BPK lists them when none has one. It skips maps, files read with too many unknown
  words and copies of the law's own Lampiran; the page of a law that names a Lampiran its text
  lacks says so. Zips, unread files and half-numbered names are left to the routine.
- The check on unknown OCR words counts those of the law's own file: a joined treaty in French or
  a list of villages is well read and unknown to the dictionaries.
- Until a record is ordered, the file named by the law's citation alone is read, else the first
  one not named a Penjelasan, then the Penjelasan files (`files_to_read` in
  `sources/peraturan_bpk.py`; 2026-12-24: BPK lists a Lampiran or a translation first for 18
  Perpres and PP, and 6 of them showed it as the law).
- An attachment that is not read and cannot be downloaded (a `.rar`) is left out of the import
  and does not keep the law from its text (2026-12-24: Perpres 32/2011).

## Why

Today the importer reads the first file whose name lacks "penjelasan" plus the Penjelasan files
and skips the rest. Of 97 records with several files, 106 files are archived but never read
(measured 2026-11-27): lampiran parts (UU 60/2024 in six files), treaty texts, a body split in
two (UU 7/2017), Penjelasan named `_pjl` or `_Penj`, and copies. UU 23/1968 has no text because
BPK lists its lampiran first.

## What we gave up

- Large joined texts: UU 60/2024's lampiran runs to about 2,350 pages, partly scanned, so OCR
  runs on Actions.
- A record waits for the routine's order before it gains its other files.
