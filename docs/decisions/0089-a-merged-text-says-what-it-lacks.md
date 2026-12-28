# 0089 A merged text says on the page what it lacks

Date: 2026-12-27 · Decided by the owner (asked for a short note on incomplete texts); change by Claude

Restores for reading what [0010](0010-versions-and-merged-text.md) promised ("the page says why") and
[0049](0049-the-strip-chooses-and-the-contents-follow.md) left on the comparison only. Uses the notice
bar of [0060](0060-version-notice-bar.md) and stands beside the warning of
[0083](0083-say-when-an-omnibus-change-is-not-in-the-text.md).

## What

- **A warning above every merged version that is not complete**: "Teks ini belum lengkap: …", with what
  is missing and a link to each law concerned (`web/src/lib/incomplete-notice.ts`):
  - "UU 6/1965 belum diterapkan": none of that law's changes is in the text;
  - "sebagian isi UU 2/2014 belum diterapkan": some of its instructions are not;
  - "bunyi baru Pasal 8 belum terbaca": the pasal shows its earlier wording. More than four are counted;
  - "2 perubahan belum tersedia": amendments we do not have.
- **It looks back over every version before it.** The record listed only what the newest amendment left
  out, so the UUD 1945's newest text said nothing of its first two amendments, which had no text here until 0091.
- An instruction that changes only the Penjelasan does not count, also when the list skipped its number.
- A law page can carry two warnings, this one and the one on omnibus laws (`DocumentView.warnings`).

## What we gave up

- An instruction not applied may since have been overtaken by a later wording of the same pasal; the text
  is then right and the note still stands (UU 7/1992: Pasal 7 huruf c of 1998). We cannot tell.
