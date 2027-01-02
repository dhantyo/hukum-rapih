# 0107 A table the two readings do not settle is filled with the page's own words

Date: 2027-01-02 · Asked for by the operator ("is the table missing"); change by Claude

Half of the tables in the annexes of UU 3/2021 and UU 18/2023 were shown as loose lines, among them 14 of
the 28 that have a number ("Tabel 6"). Decision [0085](0085-tables-of-scans-are-kept-when-two-readings-agree.md)
keeps a scanned table only when a second reading of its cells gives the numbers of the page's stored text. It
left out good tables for a digit read otherwise, for a heading with two years in it, or because the wrong
lines were compared, and it cannot see a table without rulings between its columns.

## What

- `pdf/placed_tables.py` comes after `scan_tables.py`, for each table PP-DocLayoutV2 marks
  ([0106](0106-a-lampiran-is-shown-in-paragraphs.md)) that has none yet. It reads no number: **the words of the
  stored rows are put in the cells they stand in**, by where the OCR found them.
- The cells come from the rulings, found here or by img2table. Where those give no table that passes, **the
  columns are where amounts stand under each other and the rows are the printed lines that have an amount**;
  last, img2table's own columns for tables without rulings.
- A heading printed white on black is turned round first.
- **The table is kept only when every word has one place**: it holds all the letters of the rows it stands for,
  no cell has two amounts, no name stands level with another row's amount, no amount stands among the names,
  each column has a heading of its own, and no row is the torn-off end of an amount. A list whose columns of
  words fall together stays lines.
- A ruled cell left empty that prints something takes a dash, or words the page's reading missed. A number
  missed there is left out.

## Why

The second reading guards against a misread digit, but the loose lines show that same digit. Refusing the
table hid nothing and made the page unreadable. What a table can add is a word in the wrong place, so that is
what is checked.

Measured on the 326 pages of the first annex file of UU 3/2021, which have 253 tables: 124 were kept before,
244 now. Of the columns with one printed total that could be added up, 84 of 113 give it to the rupiah; the
others have subtotals or begin on an earlier page (8 of their pages were compared with the print).

## What it costs

- A misread digit in the page's stored text is now in a table. It was in the line before.
- About 5 seconds for each page that has such a table.
- Words printed on two lines without rulings round them can stand in two rows.
- Tables of words alone, without amounts, still need rulings.
