# 0094 The Peraturan list is made to scan

Date: 2026-12-27 · Decided by: the operator (asked for better usability of the page); design by Claude

## What

- **Kinds of law are visible.** They are a row of links with the number of laws each holds under the chosen year
  and status, not a picker. On a narrow window the row scrolls sideways and brings the chosen kind into view.
  During a search the counts are left out: they would not count the full-text results.
- **Year and status stay pickers** (since decision 0098 on the title's line, and status over its column when there is no search), on one line with the count and the order ("terbaru dulu"). The year picker
  offers only years that have a law under the other filters.
- **"Hapus filter" keeps the words of a search.** "Atur ulang" went to the bare list and lost them.
- **Rows have columns**: number, title with its facts, status. The whole row opens the law. (Until
  2026-12-28 the laws stood under a heading for each year; the number says the year already, decision 0098.)
- **Titles are links in the accent**, here, in the search results and on the topic pages, which use the same
  rows (`web/src/components/law-row.tsx`). (In the ink until 2026-12-28: the operator found that they no longer read as
  something to open.)
- **A search with no result under a filter says so** and offers the same search without the filters.

## Why

The number, by which lawyers look a law up, and the status stood inside a grey line under each title, at another
place in each row. The kinds of law were hidden in a picker that did not say what it held. The order was not
stated, and nothing marked where a year began.

## Cost

- The text of a row cannot be selected with the pointer: the link covers it.
- On a phone some kinds of law are out of sight until the row is scrolled.
- On the topic pages a law in force now says "Berlaku", and what a law amends is no longer bold.
