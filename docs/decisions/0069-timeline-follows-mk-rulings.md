# 0069 The topic timeline follows MK rulings on a whole law

Date: 2026-12-19 · Decided by the owner; change by Claude

The second step of [0068](0068-whole-law-mk-rulings.md): the parts and dates read there
change what the timeline of [0065](0065-a-topic-timeline.md) draws.

## What

- **A law a dated ruling struck down ends on the day it was read out**, with "dibatalkan oleh
  Putusan MK …", a link to the ruling's PDF on BPK, and the end mark a revoked law has. It is
  not drawn in force, whatever BPK's status says (UU 20/2002 is "berlaku" there).
  `struck` in `topik/<slug>.json`.
- **A law the ruling says applies again shares its line with the struck law.** The struck law
  stands in that law's lane from its own date to the ruling, even when it is outside the topic,
  and the law goes on from the ruling with its citation and "berlaku kembali" above the line:
  UU 11/1974, UU 7/2004, UU 11/1974 again, then UU 17/2019 on one line. Laws on one subject
  follow each other, one in force at a time, as they did (2026-12-20, asked by the owner over a
  dotted stretch and a side lane for the struck law). `revived`; `_Timeline._lanes`,
  `splitAtRevival` in `web/src/lib/lineage-layout.ts`.
- A ruling with no date changes nothing (0028).

## What we gave up

- A law page still shows BPK's status: whether it shows a status we compute is the open question
  of decision 0031.
- A struck law that a later law replaced before the ruling keeps ending at that law.
- A revival the amar BPK quotes does not give stays unseen: none is recorded for UU 15/1985
  after UU 20/2002. Reading one from the ruling's own text is a later step ([0070](0070-the-courts-own-amar.md)).
