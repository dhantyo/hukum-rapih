# 0075 Above the text, below the rail, each block is one closed line

Date: 2026-12-23 · Decided by the owner; change by Claude

On a phone the law text started below the first screen. On UU 11/2008 at 390 × 727 (Pixel 5,
measured on 2026-12-23) the Pembukaan began at 812px: the version strip was open across the page, the
notice bar was a filled box with a bordered button, the note on automatic assembly took a line of its own and
"Penjelasan menurut teks asli UU 11/2008." took another. `DESIGN.md` already said that below
1344px each block above the text is one closed line, and that a notice is one line with a thin rule
on its start edge. The design review of 2026-12-18 recorded the gap.

## What

- **The version strip is a closed line below 1344px**: "Versi", then the version being read
  ("Teks setelah UU 1/2024 · 2 Jan 2024"), then a chevron that opens it. It is the same
  `RailBlock` (`web/src/components/rail-block.tsx`) as the fact blocks of decision 0050, with no
  heading in the rail, where the strip stays open as before. A comparison has no version being read,
  so its strip stays open across the page and marks the two compared versions.
- **The notice is inset text** (supersedes the look in decision 0060): a 2px rule on its start
  edge, no fill, which text this is in semibold, and the ways to another text as inline links after a
  middle dot rather than buttons. The note on automatic assembly sits under it in the small muted
  size.
- **"Penjelasan menurut teks asli …" joins the notice's note** where the notice has one (a merged text,
  `mergedView` in `web/src/lib/merged-view.ts`); a merged text with no such notice keeps the line
  above its text (`MergedNotes`).
- Below 1344px the rail has no bottom padding of its own, and its gap to the text is `space.s4`.

On UU 11/2008 at 390 × 727 the Pembukaan now starts at 615px, on the first screen. At 1440px the rail is
unchanged: the row positions match the live site.

## What we gave up

- **Buttons in the notice** (decision 0060): a bordered button per way out took a line of its own on
  a phone. A link in the line is still the one place Bandingkan lives.
- **The topics and the status on one line with the strip**: not tried; the topic names are as long as
  the records give them, and two topics wrap to three lines on a phone.
- **12px of a narrow screen's width** on a page with the drawer's tab: the tab (PR 143, made bigger
  on request) is fixed over the start edge and covered the first letter of each line under it, so the
  page clears it (`CLEAR_TAB` in `web/src/components/doc-layout.tsx`); its text starts 12px further in
  than the header's.
