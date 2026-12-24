# 0082 An MK ruling that strikes an amending law undoes its changes in the merged text

Date: 2026-12-24 · Decided by the owner (asked to fix UU 24/2003); change by Claude

The step after [0079](0079-a-law-page-follows-whole-law-mk-rulings.md). Rulings 1/PUU-XII/2014 and
2/PUU-XII/2014 struck UU 4/2014 down "beserta lampirannya" (Perppu 1/2013) on 13 February 2014 and say
UU 24/2003 as amended by UU 8/2011 "berlaku kembali sebagaimana sebelum diubah" by the Perppu. Our
versions from 2013 on kept the Perppu's changes: today's text still had its Pasal 18A, 18B and 18C.

## What

- **The ruling is a version of its own.** `history.points` gets a point of kind `putusan` on the day
  the ruling was read out, with the rulings and the amending laws it undoes (`undoes`): the struck
  law and the Perppu it enacted (`_undoings` in `pipeline/src/hukum_rapih/history.py`). It is written
  only for a dated ruling whose parts say both that the whole amending law does not bind and that
  the amended law applies again ([0068](0068-whole-law-mk-rulings.md)).
- **From that point on the undone changes are left out** of the merged text (`corpus/merge.py`) and of
  the comparison (`corpus/version_history.py`); the point before it keeps them, since they applied
  until the ruling. UU 24/2003 on 2014-02-13 reads as on 2011-07-20, and UU 7/2020 changes that text.
- The version is named "Setelah Putusan MK 1/PUU-XII/2014 dan 2/PUU-XII/2014"; its id is the
  point's (`uu_24_2003_2014-02-13`). In Akoma Ntoso it is an `eventRef` whose source is a
  `jurisprudence` reference.

It changes UU 24/2003 only (2026-12-24).

## What we gave up

- A ruling on part of an amending law changes no text (0028's other kinds).
- An amending Perppu that a later law revoked keeps its changes in the merged text: UU 30/2002 after
  UU 3/2010 (`docs/open-items.md`).
