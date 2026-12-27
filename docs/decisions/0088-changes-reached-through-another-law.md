# 0088 Changes that reach a law through another one are merged into it

Date: 2026-12-26 · Decided by the owner (continue with the laws left out of [0084](0084-an-omnibus-laws-changes-are-merged-law-by-law.md)); change by Claude

## What

- **A change inside an omnibus law is merged into the law it changes** ([0087](0087-a-change-inside-a-block-belongs-to-the-law-it-changes.md)
  only moved it there): UU 4/2026 has an `amends` entry for UU 7/1992 `at` "Pasal I", `through`
  uu_4_2023. UU 4/2026 stays in UU 4/2023's collection alone.
- **A law that only enacts a Perppu is changed in the Perppu's text** (`text_law` in
  `pipeline/src/hukum_rapih/relations.py`). UU 1/2015 has two pasal and attaches Perppu 1/2014; UU 8/2015
  and UU 10/2016 change the Perppu's pasal. Its newest text showed the changed pasal beside those two,
  and none of the others. Also UU 15/2003 (Perppu 1/2002), UU 36/2000 (Perppu 1/2000) and UU 37/2000
  (Perppu 2/2000). "Teks asli" stays the law's own text; the notice names the Perppu whose Penjelasan
  is shown (`textOf`).
- **A second reading where there is no second PDF.** UU 7/2021, UU 4/2023, UU 4/2026 and UU 1/2026 are
  scans our OCR read; each file also has the text layer of the scanning software.
  `pipeline/scripts/compare_text_layer.py` prints the words that differ. For the seven laws added here the
  differences are slips of the layer. The pages are in the Hugging Face mirror and on archive.org
  (`docs/sources.md`), the sha256 the same.
- **A PP or Perpres amends no UU** (`may_amend`): seven whose titles quote an amended UU ("Pelaksanaan
  Undang-Undang Nomor 15 Tahun 1997 … Sebagaimana Telah Diubah …") gave UU 15/1997, 23/2006, 9/1966 and
  8/1983 versions that never were.

## What we gave up

- UU 7/1983 keeps its warning: the tariff tables of UU 7/2021 (Pasal 11, 11A, 17) are read with their
  columns mixed.
- UU 5/1999 keeps its warning until its reparse. Its stored text came from an unreadable text layer; the
  text store has read the scan with our OCR since, but "Pasal !" for its first heading kept the body in
  the preamble (rule L2, parser v43).
