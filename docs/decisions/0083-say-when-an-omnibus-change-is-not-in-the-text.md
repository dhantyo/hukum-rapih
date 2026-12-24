# 0083 A law page says when an omnibus law changed it and the change is not in the text

Date: 2026-12-24 · Decided by the owner (asked for a notice on every law Cipta Kerja changed); change by Claude

The first part of the omnibus amendments of [0025](0025-relations-from-the-text.md). Cipta Kerja changed
UU 40/2007 (PT), UU 25/2007 (Penanaman Modal) and dozens of other laws, and their pages showed the
older text with nothing to say so.

## What

- **The targets are read from the omnibus law's own lead-ins** ("Beberapa ketentuan dalam
  Undang-Undang Nomor 26 Tahun 2007 … diubah sebagai berikut:", "Di antara Pasal 53 dan Pasal 54 dalam
  …"), each with the pasal that makes the change (`pipeline/src/hukum_rapih/omnibus.py`). A law with
  two or more is an omnibus law. Found on 2026-12-24: Perppu 2/2022 changes 75 laws, UU 11/2020 72,
  UU 4/2023 16, UU 7/2021 4 and UU 1/2026 3. BPK lists every one of them but UU 23/2014, which Perppu
  2/2022 changes in its Pasal 176; what only BPK lists are earlier amending laws of the same targets.
- They are `relations` of the omnibus law (textualMod `substitution`), **not** `amends`: the changes
  are not read yet, so no version can be built from them.
- **A warning above the newest text** (`unreadNotice` in `web/src/lib/unread-notice.ts`): "Teks ini
  belum memuat perubahan oleh Perppu 2/2022 tentang Cipta Kerja (ditetapkan dengan UU 6/2023).", with a
  link to the pasal that makes the change, or to the law where its heading is not one we can link. It
  stands on the law's own text, or on its newest merged text, and on an older merged text dated after
  the change. An omnibus law no longer in force is left out: Perppu 2/2022 replaced UU 11/2020.
- **Seven ordinary amendments were missing too**, their titles abbreviated or misread ("ATAS UU NOMOR
  5 TAHUN 1986", "TAHUN I99O"): UU 45/2009, 49/2009, 50/2009, 51/2009, 32/2024, 61/2024 and 18/1951
  (`from_title` in `relations.py`). The laws they amend have versions now.
- **A date of force after the promulgation gives way to the text** where the amending law says it
  took effect on promulgation: BPK dates UU 51/2009 "2017-10-29", eight years late (`took_effect`
  in `history.py`). An earlier one stays: retroactive force.

## What we gave up

- The changed text itself: merging each target is the next step (`docs/open-items.md`).
- UU 1/2026 also adjusts penalties in tables of its Lampiran; those laws carry no warning.
