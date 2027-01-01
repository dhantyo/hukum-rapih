# 0085 A table of a scanned page is kept only when two readings of it agree

Date: 2026-12-25 · Decided by the operator (rebuild the tables, with a safety check); change by Claude

Most annexes of PP and Perpres are scans, and many are tables: salaries, budgets, tariffs. As lines
their columns run together ("4. Jepang b. Ngurah Rai, Bali" in Perpres 69/2015). Builds on rule S44
(`docs/parser-rules.md`) and the text store ([0033](0033-text-store.md)).

## What

- **The rulings give the cells** (`pdf/scan_tables.py`): long strokes, and dotted lines, are found in
  the page's picture with OpenCV. The boxes they close in must fill a grid once each, else there is no
  table. A heading over several columns keeps its span (`tables.Span`).
- **A cell holds the amounts of one row** (`rows_run_together`, for typed PDFs too): a table whose rows no
  ruling parts, and which could not be told apart, stays as lines (2026-12-28: 93 stored tables had a
  whole column in one cell, most of them the salary tables of PP 34/2003 and PP 34 to 36/2014).
- **The rows and columns come from img2table and from the rulings found here** (2027-01-01, the owner asked
  to use a library). Both go through the same check, and of two tables for the same rows the one that
  tells more cells apart is kept. In img2table's cells the page's own lines are placed by where they
  stand; a line over several cells is cut by how much print each has, or the cells are read one by one.
  Every cell is still read by itself as well: where that gives a number of as many digits but other
  ones, the table stays as lines.
- **A cell over several rows is cut when its print stands level with an amount in each of them**: names
  run together at a gap in their ruling (2027-01-01: 148 cells, "Kab. Mimika Kab. Nabire" in Perpres
  104/2021). The name of a merged cell stands in the middle of its rows.
- **A slanted page is straightened first**, by the slope of its rulings (`straighten`): the borders of a
  row lie at the height of the next row's across such a page.
- **A sliver of a ruling at a cell's side is wiped before the cell is read** (`_print_of`). The number
  check cannot see it: a digit that stands alone is not compared (2026-12-26: "1 320.434.742" for a
  printed "320.434.742").
- **A page that gives no table is looked at again with a keener eye** (`KEEN`): paler rulings, narrower
  columns, lower rows. The check is the same for both.
- **A few cells may be open at a gap in a ruling** (`OPEN`): they stand where the other rows and columns
  have their borders, unless print is near those (2026-12-28: a gap at the edge of a page of UU 3/2021
  had left 43 rows as lines).
- **Dashes too small for the OCR are known by their shape**, and those as small as a speck only where
  three or more stand under each other in a column.
- **Each cell is read apart from the others.** The cells are laid on a white sheet with space between
  them and read by Indra, so no line of print crosses a border. A lone digit or dash the OCR misses is
  looked at again.
- **The page's stored text is the second reading.** The table is kept only when its numbers of two
  digits or more are those of the stored lines it stands for, no more and no fewer, and it holds
  `WORDS_AGREE` of their words. The page keeps its lines when they differ, when a cell with print
  cannot be read, when a cell holds a mark that is no character (a status circle was read as "0"), or
  when several printed rows stay run together in one.
- **The check has the last word, on the table as it is stored** (`agrees`), and the amounts of each row
  must stand together on one printed line: the stored rows, or on a slanted page a fresh reading of
  the straightened page, as the stored rows of such a page run neighbouring lines together
  (2026-12-26: 482 stored tables had lost numbers, or showed the amounts of the row above).
- `read_tables` holds the tables of PDFs with a text layer to the same check, and leaves a page printed
  sideways as lines.
- `lampiran-tables.yml` reads the files; a law takes its tables at its next reparse.

## Why

A budget with a digit lost is worse than lines a reader can see are jumbled: a first try read
"2.998.606.225" as "2.998.606.22". Two readings of one picture seldom make the same mistake in the same
number. The check costs tables: of 112 sampled scans with ruled tables it keeps 78.

## What it costs

- Both readings are Indra's, so a digit it always misreads passes. Numbers of one digit are not
  compared, as the OCR of a whole page often misses them.
- Tables without rulings, and those with a cell shaded to mean something (a timeline), stay lines.
- A law can show some pages of a long table as a table and others as lines.
