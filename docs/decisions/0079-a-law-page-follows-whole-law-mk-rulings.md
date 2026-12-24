# 0079 A law page follows MK rulings on a whole law

Date: 2026-12-24 · Decided by the owner (asked to show the rulings that struck a whole law on its page); change by Claude

The third step of [0068](0068-whole-law-mk-rulings.md), after the timeline
([0069](0069-timeline-follows-mk-rulings.md)), and the first answer to the open question of
[0031](0031-relation-kinds-from-akoma-ntoso.md): a status we compute, here only for a
ruling on a whole law.

## What

- **A law a dated ruling struck down is "Tidak berlaku"**, whatever BPK's status says, and its
  status line names the ruling: "Tidak berlaku · dibatalkan oleh Putusan MK 001-021-022/PUU-I/2003
  (15 Desember 2004)", a link to the ruling's PDF on BPK. The status is set once, where the corpus
  reads a record (`STRUCK` in `pipeline/src/hukum_rapih/corpus/regulations.py`), so the law page,
  the catalog, the status filter of search and the collections all show it; the record keeps BPK's
  status as BPK gives it. On 2026-12-24 it changes UU 20/2002, UU 7/2004, UU 9/2009 and UU 4/2014,
  which BPK lists as "berlaku" (UU 27/2004 and UU 17/2012 it lists as not in force already).
- **A law the ruling says applies again** loses the struck law from "dicabut oleh" and says
  "berlaku kembali menurut Putusan MK …" (`_revival` in `corpus/laws.py`): UU 25/1992 (by the ruling
  on UU 17/2012). UU 15/1985 and UU 11/1974, revoked again since (UU 30/2009, UU 17/2019), name
  only that law: the status line says where a law stands, not its history. Its status stays
  BPK's: whether a revived law is in force again is not read.
- A ruling with no date changes nothing (0068).

## What we gave up

- A ruling on part of a law, or with a condition, changes no status (0028's other kinds).
- A merged text still applies a change that a struck law made: UU 24/2003's versions from
  Perppu 1/2013 on keep its changes, though the ruling on UU 4/2014 (which enacted it) struck them
  (`docs/open-items.md`).
