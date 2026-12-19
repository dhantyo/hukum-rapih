# 0069 The topic timeline follows MK rulings on a whole law

Date: 2026-12-19 · Decided by the owner; change by Claude

The second step of [0068](0068-whole-law-mk-rulings.md): the parts and dates read there
change what the timeline of [0065](0065-a-topic-timeline.md) draws.

## What

- **A law a dated ruling struck down ends on the day it was read out**, with "dibatalkan oleh
  Putusan MK …", a link to the ruling's PDF on BPK, and the end mark a revoked law has. It is
  not drawn in force, whatever BPK's status says (UU 20/2002 is "berlaku" there).
  `struck` in `topik/<slug>.json`.
- **A law the ruling says applies again is not replaced by the struck law.** It keeps its lane
  and runs on; the stretch from the struck law's date to the ruling is dotted (not in force),
  with "berlaku kembali: Putusan MK …" under it. The struck law branches off into a lane of its
  own and ends at the ruling (`revived`; `_Timeline._lanes`, `replacers` in
  `web/src/lib/lineage-layout.ts`).
- A ruling with no date changes nothing (0028).

## What we gave up

- A law page still shows BPK's status: whether it shows a status we compute is the open question
  of decision 0031.
- A struck law that a later law replaced before the ruling keeps ending at that law.
