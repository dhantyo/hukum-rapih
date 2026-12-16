# 0049 The strip chooses, the contents follow the reader

Date: 2026-12-15 · Decided by: the operator's brief; change by Claude

Supersedes in part [0043](0043-compare-two-versions.md) (the chooser: two pills, a drag and a
dropdown) and the contents list of a comparison in [0010](0010-versions-and-merged-text.md).

## What

- **One chooser.** The version strip chooses the two versions of a comparison. The two compared
  points are filled and tagged "kolom kiri" and "kolom kanan"; another point with text is a link that
  puts its version in the nearer column on the time axis (a tie goes to the right one; the same version
  twice is not offered). "Tukar kolom" and the quick choices ("Asli dan terbaru", "Perubahan terakhir")
  stay. The pills, their grip and drag, the line joining them, the two dropdowns, the fade and the extra
  "Bandingkan" button are gone. The glide of the two text columns stays, from the swap link only (removed 2026-12-15, see 0043).
- **One short header.** A comparison's header is the title and one status line; the eyebrow, the
  subtitle and the "teks per..." notes are not shown. Missing amendments are one "Belum lengkap" note,
  in the same words wherever they come from, and a comparison shows no Penjelasan note.
- **Contents that follow the reader.** The panel's list is the page's navigator: dense BAB rows, a strip
  of ticks for the shape of the law, the BAB and the pasal being read marked as the reader scrolls, and,
  where the panel is in the drawer, a line above the text that names the place and opens it. In a
  comparison it lists only the changed BAB and pasal, with a count of each kind per BAB, and each link leads to a
  row that is on the page.
- **Changed pasal first.** A merged text's and a bill's comparison start with "Yang berubah saja" on.
  A law's own text in place stays whole (decision 0010).

## Why

The reader said the same thing was asked in three places, the contents did not work in a comparison (11
of 11 BAB links led nowhere, 8 pasal links led to a hidden run, nothing followed the scroll) and two
warnings said the same. Two chooser widgets and a drag cost code (`createColumnSwap` was a pill
follower) for a choice the strip already shows on one axis.

## Cost

A reader can no longer drag to swap; BAB rows are denser and shorter titles are cut at two lines
until the BAB is current; a comparison's contents no longer show unchanged pasal. The "you are here"
line above the text was removed on 2026-12-15; the drawer's tab opens the contents.
