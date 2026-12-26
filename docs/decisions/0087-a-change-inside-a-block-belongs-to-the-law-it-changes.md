# 0087 A change inside an omnibus law's block belongs to the law the block changes

Date: 2026-12-26 · Change by Claude; corrects the text of UU 4/2023 shown since its amendment was read

Follows [0084](0084-an-omnibus-laws-changes-are-merged-law-by-law.md).

## What

- UU 4/2026 amends UU 4/2023, an omnibus law, and most of its instructions change the laws quoted there:
  "Ketentuan Pasal 1 pada angka 1 dalam Pasal 7 diubah" rewrites Pasal 1 of UU 24/2004, not of UU
  4/2023. They were read as changes to UU 4/2023's own pasal of the same number, so its Pasal 2, 4, 5
  and dozens more showed the wording of other laws. **They now go to the law the block changes**
  (`through` in `pipeline/src/hukum_rapih/omnibus.py`).
- The list is read by its own numbers (1 to 104): an instruction that prints others ("6a. Di antara Pasal
  7 dan Pasal 8 …") keeps them. 36 change UU 4/2023 itself; the rest change seven laws.
- **Those seven laws name UU 4/2026 in their warning** ([0083](0083-say-when-an-omnibus-change-is-not-in-the-text.md)),
  by a `relations` entry of UU 4/2026 at "Pasal I".
- UU 4/2023's blocks stay as they were printed, so its merged text is recorded as not complete.

UU 4/2023 is the only one of 185 amended laws that is an omnibus law (2026-12-26).

## What we gave up

- The changes themselves are not merged into the seven laws yet (`docs/open-items.md`).
