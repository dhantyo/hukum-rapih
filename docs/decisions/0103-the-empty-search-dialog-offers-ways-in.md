# 0103 The empty search dialog offers ways in, and topics are listed from A to Z

Date: 2026-12-28 · Decided by: the operator (asked for more than examples, such as an A-Z, and chose this version over those under "Tried"); change by Claude

## What

- With nothing typed, the dialog lists "Pencarian terakhir" (decision 0102) and "Telusuri": "Semua peraturan" and "Semua
  topik". While there is no history, an empty state says so, what the field understands, and what will stand there.
  The three example searches are gone.
- The dialog is the same on every page.
- While the reader types, up to two topics are offered too. A word of four letters or more also counts inside another:
  "tanah" finds PERTANAHAN.
- `/topik/` stands under letters, with a row of letters to jump by (since decision 0106 below the everyday topics).

## Why

- Examples show how to type, but help only someone who already knows what to look for. A reader who had a history got no way
  to browse at all.
- An A-Z of the laws would not help: 6,499 of the 9,789 titles (2026-12-28) begin with P, because they open with words such
  as "Perubahan", "Penambahan" and "Pengesahan". The 108 topics begin with what they are about.
- There is no "Pencarian lanjutan" form. `/peraturan/` already combines words, jenis, tahun and status, and the field reads
  a pasal, or a number and year. The dialog now leads there and says so.

## Tried

In the place of the history's empty state, or under the history:

- The eight everyday problems of the home page. On the home page they stood right behind the dialog.
- The eight laws in force with a short name of their own (KUHP, UU ITE). The operator preferred the problems to these.

## Cost

- A reader on another page who has a problem and no word for it must go to the home page or to Topik.
- Opening the dialog reads the topic index.
- P (35) and K (20) hold half of the topics, so their lists stay long.
- Topic names are as BPK prints them, in capitals (decision 0040), and some say little to a layman.

## Not done

A Topik filter on `/peraturan/`: neither the catalog nor the full-text index has a law's topics.
