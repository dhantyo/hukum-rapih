# 0058 A law keeps its own versions; a chain of replaced laws is a relation

Date: 2026-12-16 · Decided by: the operator; change by Claude

Reverses the folding of `a215a8788` (a collection "takes in the laws its base replaced", 2026-12-15) and the line in `data/koleksi/README.md` that says so. Keeps its `lineage`.

## What

- A law is the work of its own addresses: `/<jenis>/<nomor>/<tahun>/`, `asli/` and `<yyyy-mm-dd>/` under it show that law's own text, and only that law's (decision 0038). No text is filed under another law's address.
- Every law that has amendments keeps a collection of its own, whether or not a later law replaced it. UU 12/2003 keeps its chain with Perppu 2/2004 and Perppu 1/2006 and its dated versions; UU 10/2008 has its own.
- A replaced law is a relation. The newer law's strip and steps list the laws it replaced, back to the first (`Collections.lineage`, `pendahulu` steps), each linking to that law's own page. The strip's dated versions are the law's own.
- A collection carries only the versions of its base law. The comparer's pair files stay per law.

## Why

An address must keep naming the same work. A citation such as "UU 12/2003 as amended in 2004" has one address for good; if its text sat under `/uu/10/2008/` it would move when a grouping rule changes (the replaced-on-the-same-matter rule is a word match on subjects), and a reader would see UU 10/2008's address over UU 12/2003's text. The data is keyed by work (`uu_12_2003`), and legislation.gov.uk and Fedlex keep a repealed act's versions at its own address and show being replaced as a link. One rule for every type (UU, Perppu, later PP and Perda): a work owns its versions.

The reader still sees the whole history, back to UU 22/1948, on one strip of steps.

## What we gave up

One timeline of every text of a chain on one page: a reader opens each law to read its own versions. No page compares a replaced law's text with its successor's.
