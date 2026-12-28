# 0091 The UUD 1945 has all four amendments

Date: 2026-12-28 · Decided by the owner (asked for the first two amendments); change by Claude

Completes what [0027](0027-uud-1945-and-the-1959-decree.md) and [0063](0063-the-uud-gets-a-page.md) left open.

## What

- **Perubahan Pertama and Kedua are read from BPK's own PDFs**, which are typed. The parser had waited for
  a Pasal 1; an amendment of the UUD prints only what it changes and opens with Pasal 5 or 18 (rule S53 in
  `docs/parser-rules.md`). Ketiga and Keempat, one run of text before, have their pasal too.
- **The lead-in says which ayat change.** BPK's copies print another number twice: "Pasal 27 Ayat (3)" as
  (1), "Pasal 13 ayat (2)" as (3) and (4). The merged text counts from the ayat named; the amendment's own
  page keeps the number printed, and "Pasal 281" for 28I.
- **Pasal 23 is changed whole** by Perubahan Ketiga (`MPR_WHOLE` in `amendments.py`): it names ayat (1) to
  (3), and the matter of the old (4) and (5) went to Pasal 23C and 23E.
- The MPR's consolidated text (BPK's `UUD45_SatuNaskah.pdf`) is the check for these, never a source: it is
  compared (`scripts/check_uud.py`), not stored.

## What we gave up

- The renumbering, the Aturan Peralihan and the Aturan Tambahan of Perubahan Keempat are not applied. The
  page says so (0089). Done since: [0092](0092-a-change-can-give-another-number.md).
- Typing errors of BPK's copies stay ("danWakil Presiden", "medapatkan").
