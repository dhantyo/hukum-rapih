# 0093 The merged text has the headings and the inserted parts of its amendments

Date: 2026-12-28 · Decided by the owner (rules in the pipeline, not fixes of single laws, so that every law
can be read again); change by Claude

Extends [0092](0092-the-uud-is-whole.md) to every amended law. Supersedes, for headings, the "recorded and
not applied" of [0010](0010-versions-and-merged-text.md).

## What

- **One rule places a heading, however the instruction words it.** An amending law goes through the amended
  law in order, so a heading stands over the pasal printed under it, or over the first pasal of the
  instructions after it (`headings.py`). `corpus/merge_headings.py` finds the place from that pasal: a new
  BAB, Bagian or Paragraf starts there, a renamed one keeps its pasal, one "diubah menjadi" another gets its
  number, a deleted title leaves its pasal to the unit above.
- **What an amendment puts in between two others is one of its own**: an ayat "(1a)", an item "13a." or "f1."
  (parser rules S55, S56, and the same in the wording of an amending law). They stood in the text of the one
  before them.
- **What is left is reported, not lost**: the self-check `glued_items` names inserted labels left in a text,
  `scripts/merged_headings.py` each heading without a place.
- Reading the headings also found pasal the merged texts lacked: UU 10/1995 Pasal 64A and 92A, UU 15/1997
  Pasal 35A to 35G, UU 15/2003 Pasal 43I to 43L.

## What we gave up

- A heading whose place is not certain is not put in; the text then keeps the older division.
- "Judul BAB XV dihapus" (UU 18/2025): a BAB without a title is not drawn.
