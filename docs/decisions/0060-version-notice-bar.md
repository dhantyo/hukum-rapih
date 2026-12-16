# 0060 A notice bar says which text is on the page and moves the reader

Date: 2026-12-16 · Decided by: the operator; change by Claude

Builds on [0038](0038-one-page-per-law.md) and [0059](0059-three-blocks-each-with-one-job.md).

## What

- A law page can carry one **notice bar** above its text (`NoticeView` on `DocumentView.notice`, drawn by `NoticeBar`, `role="note"`). The view decides which case applies; the page only draws it.
  - An **older merged text** (not the newest): amber, "Versi 24 Feb 2025 (setelah UU 1/2025)", buttons "Lihat versi terbaru" and "Bandingkan dengan versi terbaru".
  - An **amending law's page**: neutral, "Undang-undang pengubah UU 11/2008", buttons "Teks UU 11/2008 setelah perubahan ini" and "Bandingkan". The strip's own compare button is gone from that page, so the link exists once.
  - The **original text** (`asli/`) where a merged text exists: neutral, "Teks asli", button "Lihat versi terbaru".
  - None on the newest merged text, on a law without merged versions, on a bill and on a comparison.
- The buttons are links in the site's `button` style. The words are page chrome; a law's text is never changed (decision 0040).
- The strip's two targets read differently. A point has two lines: the text it opens ("Teks asli", "Teks setelah UU 1/2025") and, muted under it, its date and a link to each amending law written with a leading arrow ("24 Feb 2025 · ↗ UU 1/2025"). The row is one link to the version's text; the arrow link is the only other link on it and always means the law that made the change. The arrow and the two-line shape carry the meaning; a legend line was tried and dropped as noise. The point being read has a ring around its dot as well as its colour.

## Why

A merged text of an older version looked the same as the newest. The reader had no word on the page saying which text they were reading, and no way to the newest one but the strip. Two links on one strip row (the version, and the law that made it) looked alike and a hover title cannot tell them apart on a phone, so the difference is in the words and the arrow, which are always visible.

## What we gave up

- A sentence under the title ("Anda membaca versi ...") was rejected: easy to skip and not actionable, since the way out is a button, not a sentence.
- An outlined chip with hover text for the law link was rejected: hover does not exist on a phone and does not say which link opens what. Titles stay as a bonus only.
- Height: a strip row has two lines and more padding, so the rail is taller.
