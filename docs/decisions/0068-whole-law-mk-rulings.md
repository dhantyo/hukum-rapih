# 0068 MK rulings on a whole law are read first, with the day they were read out

Date: 2026-12-19 · Decided by the owner; change by Claude

The owner asked to start on the MK rulings of [0028](0028-mk-rulings-as-data.md), beginning
with UU 20/2002 (Ketenagalistrikan), which the Constitutional Court struck down in full and the
topic timeline still drew as in force. This is the first slice of 0028.

## What

- **Whole-law rulings only, for now.** `rulings.py` reads each ruling's amar as BPK prints it
  and writes `parts` on the ruling when a point says the whole law "bertentangan dengan
  Undang-Undang Dasar … Tahun 1945" and "tidak mempunyai (memiliki) kekuatan hukum mengikat",
  with nothing after it. A point that names a pasal, a phrase or a condition ("secara bersyarat",
  "sepanjang …") gives no part. Of the 173 rulings, 5 give one (2026-12-19): UU 20/2002,
  UU 27/2004, UU 7/2004, UU 9/2009 and UU 17/2012. It runs in `hukum-rapih relations`.
- **A law that applies again** is a `revives` part, when the amar says so of a law in `data/`:
  UU 11/1974 (by the ruling on UU 7/2004) and UU 25/1992 (on UU 17/2012). For UU 17/2012 that
  sentence is BPK's own note after the amar ("Dari putusan MK ini, maka dinyatakan bahwa …").
- **The date** is the day the ruling was read out, from its PDF after "diucapkan dalam Sidang
  …" (the first years' rulings: "diucapkan pada hari ini …"), in digits or in words, with the
  court's notice on each page and the page numbers left out (`ruling_dates.py`). BPK's Cloudflare check is passed from GitHub
  runners (`docs/sources.md`), so `ruling-dates.yml` reads them there and commits the dates; the PDFs are not kept. A ruling
  whose PDF gives no date keeps none. The BPK importer keeps a ruling's date when it reads the
  page again.

## Why

BPK's status for UU 20/2002 is still "berlaku", and the amar is the only place in our data that
says otherwise. The whole law is the case with the least room for error: no target inside the
text has to be found. The date has to come from the ruling, since a ruling binds from the day it
is read out, and BPK gives no date.

## What we gave up

- The other kinds of 0028 (phrase, provision, conditional, rewrite) are not read yet.
- A whole-law ruling whose BPK amar leaves out "kekuatan hukum mengikat" (UU 16/2003) or whose
  revival is only in the PDF is not read; the PDF is the authority (0028) and is read for its
  date only.
- The site uses them from decision 0069, on the topic timeline only.
