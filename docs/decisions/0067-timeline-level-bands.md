# 0067 A topic's timeline is cut into bands, one per level

Date: 2026-12-19 · Decided by the owner; change by Claude

The owner asked for the level bands of `docs/plan-law-versions-2026-12.md` section 6, built
before the lower levels are published, so they are ready when PP or Perpres arrive. This extends
[0065](0065-a-topic-timeline.md) and [0066](0066-a-topic-timeline-trunk.md).

## What

- **A law's level is the huruf of UU 12/2011 Pasal 7 ayat (1)** that names its kind: "a" the UUD
  1945, "c" UU and Perppu, "d" PP, "e" Perpres (`LEVELS` in `corpus/lineage.py`, `level` in
  `topik/<slug>.json`). Tap MPR ("b") and the two Perda ("f", "g") get theirs when those types
  are published. Keppres is in no huruf and is not drawn. A law of a published type with no
  level fails the export when it is drawn (`_level`).
- **A lane holds laws of one level.** A law that replaced a law of another level starts a lane of
  its own (`_Timeline._lanes`).
- **Bands go from the highest level down,** and the trunk of 0066 is on top inside each band
  (`_trunk_first`).
- **A band is drawn only when the chart has laws of more than one level:** a hairline across the
  chart and the level's name, which stays at the left edge while the chart scrolls
  (`bands` in `web/src/lib/lineage-layout.ts`, `BandHeading` in `lineage-chart.tsx`). The name is
  a heading, and each band's laws follow it in the page, so a screen reader hears them band by
  band.

## What we gave up

- The site publishes UU, Perppu and the UUD only, and the UUD is in no topic, so no topic has two
  levels yet: no band shows on the site today.
- The plan's "other bands paler" is not drawn on its own: a law outside the topic is paler
  already (0066), whatever its band.
