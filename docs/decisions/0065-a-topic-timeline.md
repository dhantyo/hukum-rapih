# 0065 A topic's page draws its laws on a timeline

Date: 2026-12-19 · Decided by the owner; change by Claude

The owner asked for a timeline instead of the tree, with lines that run left to right and
amendments hanging under them (`docs/plan-law-versions-2026-12.md`, section 6). This is step 2 of
that plan: the timeline on a topic's page (decision 0064). It changes the note of 2026-12-16 in
[0058](0058-a-law-keeps-its-own-versions.md), "Replaced is not modelled": a replacement is now
read from the stored relations, as below. The rest of 0058 stands: a law keeps its own versions
and its own address.

## What

- **Replaced.** Law A replaced law B when A's `relations` revoke all of B (a `repeal` with no
  `pasal`, `scope` or `subtype: sebagian`), B is not itself an amending or enacting law, A is not
  a law whose subject starts "Pencabutan", and A does not enact B as a Perppu
  (`corpus/lineage.py`, `Lines`). It is read from the law's own text, not guessed from subject
  words: the guess 0058 removed stays removed. The owner chose no confirming step: a confirmed
  badge is for later (plan section 5).
- **Lanes.** A topic's laws that are not amending laws and have a date are drawn on lanes over
  time. A law that replaced one law continues its lane; one that replaced several takes the
  middle one, and the others bend into it at its date (`topic_timeline`). Lanes with a law in
  force come first, then the newest. Only lines with history are drawn: a line of one law with no
  changes stays in the list below. A law with no date is left out, not placed at a guess.
- **In force** is BPK's status "berlaku" and not replaced. BPK lists Perppu 37/1960 as
  "berlaku" though UU 11/1967 revokes it; the line follows the revocation.
- **Under a lane:** each amendment, partial repeal and Perppu hangs on a stem at its date. A
  Perppu forks under the lane and rejoins at the date of the UU that enacted it. A partial repeal
  has a dashed stem. When a law has more than three changes of one kind in a year, they are one
  label, "18 pencabutan sebagian pada 2024", linking to that law's page, which lists them
  (`MOST_CHANGES_OF_A_KIND_SHOWN_IN_A_YEAR`). A line that is not replaced and not in force ends
  at the law that revoked it, "dicabut oleh …", or after its last change with "tanggal akhir
  tidak tercatat": no end date is made up.
- **Labels** that would run into each other drop a row; a law's own label goes up a tier on a
  thin leader, as UU 22/2014 and Perppu 1/2014, two days apart, do.
- **Time:** a stretch of more than ten years with no date in it is cut to a shaded gap. The
  chart scrolls sideways in `ScrollRow` and opens at its right end, today.
- **Drawing:** lines in an `aria-hidden` SVG; every citation is a link in the page, lane by lane,
  with hidden words for a screen reader ("menggantikan …", the kind of each change). A legend
  under the chart says what the lines mean (`components/lineage-chart.tsx`,
  `lib/lineage-layout.ts`).
- **"Semua ketentuan mengenai X dalam UU Y"** is a partial repeal of Y, about X
  (`revocations.py`). UU 22/2014 Pasal 70 had been read as revoking all of UU 15/2011, so the
  chart drew UU 22/2014 as its successor. Recomputed with `hukum-rapih relations`, that relation
  becomes `sebagian` and UU 15/2011 is revoked by UU 7/2017 alone; no other record changes.

## Not done

From section 6 of the plan: the trunk (the selected tag's line straight on top, others paler),
bands for the levels of UU 12/2011, dasar hukum lines, the constitution's own lane, the split
fan that opens into its list, the confirmed badge, and a list view with a "Tampilkan sebagai
daftar" switch for a phone. On a phone the chart scrolls sideways.
