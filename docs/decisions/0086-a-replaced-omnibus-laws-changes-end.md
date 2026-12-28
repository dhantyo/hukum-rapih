# 0086 A replaced omnibus law's changes end where the new one changes the law

Date: 2026-12-25 · Decided by the owner (Pasal 89A of UU 18/2012 leaves the current text); change by Claude

Follows [0084](0084-an-omnibus-laws-changes-are-merged-law-by-law.md), as
[0082](0082-a-ruling-undoes-the-amendments-it-struck.md) does for an MK ruling.

## What

- **Perppu 2/2022 repealed UU 11/2020 and states its own changes anew**, to each law as it was before
  UU 11/2020: its lead-ins name the earlier amendments, never that one. So from the Perppu on, the text
  of a law is the text before UU 11/2020 with the Perppu's changes, and UU 11/2020's count no more.
- The version of 2 November 2020 keeps them: they applied until the Perppu.
- **In the data** the Perppu's point has `undoes: [uu_11_2020]` (`replaced_by` in
  `pipeline/src/hukum_rapih/omnibus.py`, `history.py`), as a `putusan` point has. It holds where one
  omnibus law repeals another and both change the same law.
- **What a reader sees**: the current text names only the Perppu at a pasal both changed. Of the laws
  merged so far, one pasal differs: UU 18/2012's Pasal 89A (administrative sanctions), which UU 11/2020
  inserted and the Perppu does not have; the Perppu inserts Pasal 91A. UU 33/2014's Pasal 56 goes back
  to its original wording, which UU 11/2020 had only repeated.

## What we gave up

- The other reading, that a pasal once inserted stays until a law removes it. No official consolidated
  text says which holds.
- An ordinary amending Perppu that a later law repealed is not covered: UU 30/2002 still has the
  changes of Perppu 4/2009 (`docs/open-items.md`).
