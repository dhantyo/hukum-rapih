# 0073 The Penjelasan's parts fold, and its numbered paragraphs hang their number

Date: 2026-12-21 · Decided by the owner; change by Claude

The Penjelasan at the end of a law folded as one block, and its parts ("I. UMUM", "II. PASAL DEMI
PASAL") were plain headings inside it. In the Umum, paragraphs printed "1. …", "2. …" ran with
their number in the text, and the paragraphs that went on under a number started at the margin, so
nothing showed where one numbered point ended. Rule S22 makes each a paragraph; rule S36 reads a
list only after a colon, so these stay paragraphs in the stored text. 138 laws of the corpus have
paragraphs numbered from "1." (counted 2026-12-21).

## What

- **Each part of the Penjelasan folds like a BAB** (`HeadingSection`, by `ExplanationHeading` in
  `web/src/components/explanation-sections.tsx`). A pasal's explanation left in the block, because
  no pasal of the body has its number, folds like a pasal of the body, with its first words beside
  the heading while closed. Its heading no longer links to `#pasal-N`, a pasal the body lacks.
  The explanation shown under its own pasal does not fold.
- **A run of numbered paragraphs is a list** in the reader text
  (`pipeline/src/hukum_rapih/corpus/numbered_paragraphs.py`, decision 0040): it starts at "1." and
  goes on only with the next number; each number is an item's `num`, and the paragraphs and lists
  after it, up to the next number, are under it. Another number, or anything but a paragraph or a list (a pasal, a heading, a table), ends the run;
  a run of one stays its paragraph.
- Words are not changed: only the number leaves its paragraph; the stored text and the AKN XML stay
  as they were.

## What we gave up

- A paragraph after the last number that closes the whole Umum is shown under that number: the
  text gives no sign where the point ends.
- A run with a number missing or misread (UU 5/1961: 7, then 9) is a list up to the gap; the rest
  stays paragraphs.
- Lettered sections ("A. …", "B. …", 10 laws) stay paragraphs.
