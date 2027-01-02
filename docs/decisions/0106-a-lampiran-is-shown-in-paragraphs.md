# 0106 A Lampiran is shown in paragraphs, as a layout model marks them

Date: 2027-01-02 · Asked for by the operator ("the text of the lampiran are like segmented"); change by Claude

A Lampiran was stored a printed line at a time (rule S23), so its sentences were cut wherever the
paper ended, and the site showed each line as a paragraph. Notes printed in the margin of UU 3/2021 and
UU 18/2023 stood inside the sentence beside them ("Lainnya atau 24,29 persen"). 1,618 laws have a
Lampiran; of their 2.0 million paragraphs 0.7 million start in the middle of a sentence. Builds on the
text store ([0033](0033-text-store.md)) and the tables beside it
([0085](0085-tables-of-scans-are-kept-when-two-readings-agree.md)).

## What

- **PP-DocLayoutV2 marks the page** (PaddleOCR, Apache-2.0, run by `rapid-layout`): paragraphs, headings,
  margin notes, tables, page numbers. `pdf/paragraphs.py` takes from it which stored rows lie in one
  region of text.
- **Two rows of a region are one paragraph when the paper ended the first**: the next row's first word
  did not fit on it. A new item (`b.`, `2)`) after the end of a sentence stays apart, and so do the
  lines of a title, centred or in capitals. Rows in a table, or in no region of text, stay lines.
- **A paragraph goes on across a page** when its last line is full, ends no sentence, and the next
  page's first region of text goes on from it.
- **A margin note is a line of its own, over the paragraph it stands beside.** The OCR often reads the
  two as one line, so the text beside the note is read again by itself to find where it starts.
- **Only row numbers are kept**, in `data/sources/paragraphs`, with the PDF's sha256 and each page's
  number of rows. The words come from the text store, none added and none left out. A row that a
  fresh reading of its page does not give again is left as it was.
- `lampiran-tables.yml` with `read: paragraphs` reads the files; a law takes them at its next reparse.

## Why

The text alone does not show it. A rule on line lengths, tried first on 944 pages of 202 PDFs, found 84%
of the lines that go on, but one in four of its joins was wrong, most of them in tables with text in
several columns. Judged by where the lines end on the paper, the model found 712 of 760 on 90 pages of
the two UU; the rest are mostly in tables, and most of its extra joins were contents lists, which are
left out.

## What it costs

- 214 MB of model and about half a second a page, on top of reading a scan's print again.
- Laws not read yet keep their lines. Only UU 3/2021 and UU 18/2023 are read so far.
- Text misread in a margin note stays so ("Ap31,51 triliun"), now on a line of its own.
- Rows of tables the store does not hold as tables are still lines.
