# 0084 An omnibus law's changes are merged, law by law

Date: 2026-12-24 · Decided by the owner (asked for UU 40/2007, UU 13/2003 and UU 4/2009 first); change by Claude

The second part of the omnibus amendments of [0025](0025-relations-from-the-text.md), after the warning
of [0083](0083-say-when-an-omnibus-change-is-not-in-the-text.md).

## What

- **The omnibus law is cut into one block of instructions per law it changes** (`blocks` in
  `pipeline/src/hukum_rapih/omnibus.py`), and each block is read as an ordinary amending law is, by
  `amendments.py`. A block ends where the omnibus law's next own pasal starts; the changed law may have
  a pasal of the same number, so a number that an instruction names or quotes does not end it.
- **Law by law.** `MERGED` lists the laws whose changes are merged. For these the omnibus law has an
  `amends` entry with `at`, its own pasal that makes the changes ("Pasal 109"); the law gets versions,
  a comparison and notes as from any amendment, and loses the warning. The rest keep the warning.
- **Before a law is added, its changed pasal are compared** in Perppu 2/2022 and in the Lampiran of
  UU 6/2023, which prints the Perppu again and was read from another PDF
  (`pipeline/scripts/compare_omnibus.py`). For the first three, 92 changed pasal: 5 words or letters
  differ, each a slip of the OCR, and every pasal has the same lines. 61 more followed on 2026-12-25,
  each with the same pasal and lines in both copies; the script says what keeps the other 11 out.
  It also looks for a change that was not recognised at all: UU 11/2020 misprints four citations
  ("Undang-Undang 6 Tahun 2017"), so it changes 76 laws, not the 72 of decision 0083.
- **UU 11/2020 and Perppu 2/2022 are two versions**, 2 November 2020 and 30 December 2022. UU 6/2023
  enacts the Perppu and shares its version. This is how the lawmaker counts: UU 2/2025 calls itself the
  fourth change of UU 4/2009, after UU 3/2020, UU 11/2020 and the Perppu, so that text has no gap now.
  The same holds for every law here whose later amendment gives its own number: no merged version misses
  an earlier amendment any more (10 did).
- **An omnibus law stays a law of its own**: it is in no other law's collection, and it keeps its own
  line on a topic's timeline. Its page and its row list no changed laws until all are merged: three of
  75 would read as all of them (`listed_amends`); nor does UU 6/2023.
- **UU 11/2020's changes end with the Perppu's version** ([0086](0086-a-replaced-omnibus-laws-changes-end.md)).
- **Links go to the pasal that makes the change** (`change_href`), as the warning's did.

Two reading errors in every amending law came to light and are fixed in `amendments.py` (rule R7): an
ayat named in a sentence ("ayat (1) dan ayat (2) dihitung") started that ayat, and a point printed
without its dot, or read as a digit, ran into the one before.

## What we gave up

- **MK rulings on single pasal are not in a merged text**, here as elsewhere: 168/PUU-XXI/2023 (31
  October 2024) gives parts of the Perppu's Pasal 81, on UU 13/2003, a different reading.
