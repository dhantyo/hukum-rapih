# 0092 The UUD 1945 is whole: another number, the BAB headings, the Pembukaan

Date: 2026-12-28 · Decided by the owner (asked to finish the UUD 1945); change by Claude

Completes [0091](0091-the-uud-has-its-four-amendments.md): the UUD's newest text is complete and its
"belum lengkap" note (0089) is gone.

## What

- **`dinomori`, a fourth type of change** beside diubah, disisipkan and dihapus. Perubahan Keempat makes
  Pasal 25E Pasal 25A, and ayat (3) and (4) of Pasal 3 ayat (2) and (3). The wording stays; the page says
  "Dinomori ulang oleh". It is not counted among the pasal an amendment changed.
- **The Aturan Peralihan and Aturan Tambahan are parts without a number** (rule S53), also in the UUD of
  1945, where they ran into Pasal 37. Their pasal count from I in each part, so wherever a number tells
  one pasal from another (the history, a comparison) they are named with it: "I (Aturan Peralihan)".
- **Perubahan Keempat prints both parts anew**, so what it leaves out ends: Pasal IV of the old Aturan
  Peralihan shows "Dihapus oleh", and the two ayat of the old Aturan Tambahan, which had no pasal, go. The
  MPR's consolidated text has neither.
- **The BAB headings the amendments print are applied** (`NewBab` in `amendments.py`, `_with_heading` in
  `corpus/merge.py`). A new BAB starts at the pasal printed under its heading and takes the rest of the BAB
  that pasal stood in (XA Hak Asasi Manusia from Pasal 28A); a printed heading replaces the title of a BAB
  that exists (X, XII to XV); BAB IV ends and leaves Pasal 16 to BAB III. In each version the result is the
  MPR's division. A heading says what changed it, and so do the two Aturan, once for all their pasal.
- **The Pembukaan is the preamble** (rule S54). It stood in the title, which no page shows. It opens
  unfolded, unlike a law's Menimbang and Mengingat: it is prose of the UUD itself.
- **The notices no longer call every amendment an undang-undang** (words of 0060): "Teks tiap versi
  disusun otomatis dari naskah perubahannya", "Perubahan atas UUD 1945", "Naskah pokok". The MPR amends the
  UUD, and a PP is amended by a PP.
- The second pasal of the new Aturan Tambahan is II, as the lead-in names it; the copy prints "Pasal III",
  which the amendment's own page keeps.

## What we gave up

- Only the UUD's amendments give their BAB headings so far. Other amended laws keep the BAB of their
  original text (`docs/open-items.md`).
- A comparison shows Pasal 25E as gone and 25A as new, not as one pasal that moved.
- The old Aturan Tambahan's two ayat are not in a comparison, which goes pasal by pasal.
