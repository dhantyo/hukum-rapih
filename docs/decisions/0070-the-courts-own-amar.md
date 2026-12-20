# 0070 The court's own amar and reasoning are read from a ruling's PDF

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
- **A law the court's reasoning says applies again counts too** (the owner, 2026-12-20). Ruling
  001-021-022/PUU-I/2003 says so only there: "Menimbang bahwa guna menghindari kekosongan hukum
  (rechtsvacuum), maka … UU No. 15 Tahun 1985 … berlaku kembali". The sentence, from its
  "Menimbang" or paragraph number to "berlaku kembali", is kept as printed in `berlaku_kembali`,
  and `rulings.py` reads it as it reads the amar. Only sentences under the last "PERTIMBANGAN
  HUKUM" before the amar are kept: what a party argues stands before that heading.
- The timeline still revives only a law the struck law had replaced (decision 0069), so a
  sentence about another law, or an older ruling the court cites, moves no line.
- Every revival the PDF names, in the amar or not, is listed on the run's log, marked "amar" or
  "reasoning". Naming laws in the run (`only`) reads all their rulings again.

## What we gave up

- A revival stated in a ruling with no "PERTIMBANGAN HUKUM" heading, in a sentence that names the
  law after "berlaku kembali", or with no "Menimbang" or paragraph number within `REACH`
  characters before it, is listed on the log but not kept.
