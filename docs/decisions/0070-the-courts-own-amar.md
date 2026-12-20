# 0070 The court's own amar is read from a ruling's PDF

Date: 2026-12-20 · Decided by the owner; change by Claude

A step after [0068](0068-whole-law-mk-rulings.md) and [0069](0069-timeline-follows-mk-rulings.md):
BPK's amar is a summary, and can leave out a law the ruling says applies again. BPK's amar of
ruling 001-021-022/PUU-I/2003 on UU 20/2002 names none, so the timeline cannot put UU 20/2002
on the line of UU 15/1985, which it had replaced.

## What

- **What the court decided is kept in its own words**: the text of the ruling's PDF under
  "MENGADILI" (also printed "M E N G A D I L I"), up to "Demikian diputuskan", as `mengadili`
  beside BPK's `amar`, with the court's notice at each page's foot left out. Read with the date
  by `hukum-rapih ruling-pdfs` (`ruling_pdfs.py`, run by `ruling-dates.yml`), and kept when BPK
  is read again.
- **A law the court's amar says applies again is a `revives` part**, as one in BPK's amar is
  (`rulings.py`). Whether a ruling struck the whole law is still read from BPK's amar only.
- **A law said to apply again only outside the amar** (in the reasoning) is listed on the run's
  log, marked "reasoning", and not written: the amar is what the court decided.

## What we gave up

- A revival the court states only in its reasoning does not show on the timeline.
