# 0062 Fold arrows on the right

Date: 2026-12-18 · Decided by the owner; change by Claude

## What

- The arrow of every fold (BAB, Bagian, Paragraf, Pasal, Penjelasan, and the Pembukaan, Batang
  tubuh and Penutup rows) sits at the right end of its heading row, all on one edge: the right
  edge of the text column. It points down while the fold is closed and up while it is open.
- Every heading starts on the text's left edge; nothing hangs in the gutter beside the contents.
- The "#" link that showed beside a pasal heading on hover is removed: the owner did not know
  what it was for, so a reader would not either. The `#pasal-<n>` anchors stay, and the pasal
  cells of the contents link to them.
- A closed block of the right rail (below 1344px) is a full-width row with its chevron at the
  right end, the same way.

## Why

With the arrow before the heading (in the gutter on wide screens, inline on narrow ones), the
headings did not start on one edge on a phone, and the eye met an arrow before the words. On the
right, titles line up with the text and the arrows form one quiet column.

## What we gave up

- The arrow next to the words it folds: on a wide column it is now up to 42rem away from a short
  heading such as "Pasal 1". The whole row stays the button, so the target is no smaller.
- A one-click link to a pasal from its heading. To share one, a reader picks the pasal in the
  contents and copies the address.
