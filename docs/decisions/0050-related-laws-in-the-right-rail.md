# 0050 What surrounds the text sits in the right rail

Date: 2026-12-15 · Decided by: the operator; change by Claude

Refines [0046](0046-one-document-page.md) (the panel held the contents and the facts) and
[0049](0049-the-strip-chooses-and-the-contents-follow.md) (the panel is for moving through the text).

## What

- **Two homes.** The left panel is only for moving through the text: the contents, or "Yang berubah"
  in a comparison. The right rail is for what surrounds it: the status, the versions and, under the
  strip, the blocks the view lists in `DocumentView.related` (`RelatedSection`): the facts of every
  kind of page, and a bill's "Perjalanan" and "Dokumen dan versi". A page with nothing to move through
  (a law with no text, a bill with no document text) has no panel and no drawer tab.
- **What the blocks hold.** A merged text: "Undang-undang" (the base law, each amending law with a page,
  "Menggantikan", "Terkait"). A law's own text and a Perppu: "Keterangan" and "Sumber". A bill:
  "Keterangan", "Perjalanan" and "Dokumen dan versi". One bill document: "Dokumen".
- **Where there is no rail** (a comparison, or a window under 1344px) the same blocks follow the strip in
  the head, each a closed ui-sdk disclosure (`components/related.tsx`; `hiddenUntilFound`, so
  find-in-page opens it). The rail shows each as a heading over its content, by CSS alone: no script
  chooses between the two, so nothing moves when the page loads. In the drawer widths and on a phone they
  are those closed lines between the strip and the text.
- **A rail taller than the window is not cut off.** It sticks under the header and sits in a
  ui-sdk `ScrollArea` capped at the window's height, as the left panel does; taller, it scrolls inside itself
  (2026-12-15: this replaced a script that made it sticky only while it fit).

## Each fact once

An amending law was named in the status line, on the strip, in the panel's list and in the sentence under
each changed pasal. From the corpus (2026-12-15, 82 collections): every "Perubahan ke-N" fact with a
page (111 of 111) has a point on the strip that names the same law. A point leads to a dated text, not to
the amending law, so dropping the fact would have lost the link. So the point carries the link: in
"Setelah UU 1/2025" the name is a link to that law and the rest of the row is still the link to the
text (a covering link under it: a link may not hold another). The fact is then left out of the list.
What stays in the list: the base law, "Menggantikan", "Terkait", and an amending law with no point or no
page. The sentence in the text ("Diubah oleh ...") stays: it is the text of the page, per pasal.

## Cost

"Perubahan ke-3" is no longer printed: the order of the points is the order of the amendments (a missing
one is a hollow point, "Perubahan kedua"). The status line still names the latest amending law next to
the strip's last point. The base law's row names the page itself and stays. A comparison needs one click
to open its related blocks.
