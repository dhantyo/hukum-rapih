# 0066 A topic's own lines are the trunk of its timeline

Date: 2026-12-19 · Decided by the owner; change by Claude

The owner asked for the trunk of `docs/plan-law-versions-2026-12.md` section 6: the selected
topic's line is drawn straight on top, and the lines it meets are drawn paler. This extends
[0065](0065-a-topic-timeline.md), which drew only the topic's own laws, so a line that left the
topic simply stopped ("dicabut oleh Perppu 2/2022").

## What

- **Laws one replacement away are drawn.** A law outside the topic that replaced one of the
  topic's laws, or that one of them replaced, is drawn too, paler (`inTopic: false` in
  `topik/<slug>.json`; `Lines.neighbours` in `corpus/lineage.py`). One step only: following
  replacements further pulls in whole other fields through an omnibus law. Followed all the way,
  "Pendidikan" had 42 laws from outside it, most of them health and labour laws joined through
  UU 17/2023 (Kesehatan), which replaced ten laws; with one step it has 7. 63 of the 86 topics have such laws.
- **The topic's line runs straight.** A law of the topic that replaced laws both inside and
  outside the topic continues an inside law's lane. A law outside the topic never takes a lane
  that a law of the topic continues: UU 20/2002 and UU 30/2009 both replaced UU 15/1985, and
  UU 15/1985's line runs on to UU 30/2009 while UU 20/2002 branches off below
  (`_Timeline._lanes`; `replacers` in `web/src/lib/lineage-layout.ts`).
- **The trunk is on top.** Lanes are ordered: those whose law in force belongs to the topic,
  then those with a law of the topic, then the rest; within each, a lane with a law in force
  first, then the newest (`_trunk_first`). Cipta Kerja, in force only as Perppu 2/2022, which is
  outside the mining topic, no longer comes before UU 4/2009 (Minerba).
- **Paler** is the same drawing at lower opacity, links and all, with "di luar topik ini" for a
  screen reader and one line in the legend, shown only when the chart has such a law. A bend
  is pale when either of its two laws is outside the topic.
- A topic that holds every law of its lines, such as "Partai Politik dan Pemilu", has no paler
  lanes and looks as before.

## Not done

The trunk is the topic's lines, not one chosen line: a topic of several unrelated lines has
several straight lines on top. The plan's other open parts (levels, dasar hukum, the
constitution's lane, the split fan, the badge, the list view) are as in 0065.
