# 0096 A pasal copies its own citation

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

Each pasal with an anchor has a "Salin" button at the end of its heading line. It copies two lines: the
citation ("Pasal 27 UU 11/2008") and a link that opens at the pasal.

- **The newest text is cited by the law's name alone.** The original of an amended law and an older
  merged text say which they are ("UU 11/2008 (teks asli)"), and link to that version.
- **A bill's pasal names the document** it was copied from and links to that document, because the
  bill's own address moves on to the next one.
- A pasal quoted inside an amending law, a Lampiran and the Penjelasan have no button.

## Why

Citing a pasal took copying its number, the law's name and the address by hand. A citation that does not
name its version lets old wording pass for the current one.

## Cost

- A button per pasal in the markup of every law: 193 KB before compression on UU 1/2023 (624 pasal) in
  the dev server, where class names are longer than in a build. No script runs per button.
- The link to a law's newest text shows whatever is newest when it is opened, so a later amendment can
  change what a saved citation leads to.
