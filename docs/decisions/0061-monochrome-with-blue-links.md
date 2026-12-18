# 0061 Monochrome, with blue only for links

Date: 2026-12-18 · Decided by the owner; change by Claude

Supersedes [0039](0039-ink-and-paper.md).

## What

- The palette is neutral greys: a white ground, a near-black grey text (about 15:1), a muted grey
  for meta, grey hairlines. Dark mode is a near-black grey with light grey text.
- One colour, a blue (`accent`), for link text and focus rings only.
- The current place (the section in the header, the BAB being read, the version on screen, a
  chosen setting, the page of a list) is marked in the ink: a rule, a filled dot or weight.
- Status words (berlaku, diubah, dicabut) and notices are grey; the word carries the meaning. A
  merged text that is not the newest is told apart by its warning icon and a darker rule, no longer
  by an amber fill.
- The comparison marks keep their tints (inserted, deleted, reworded): they are data, and three
  kinds must be told apart at a glance. Nothing else uses them.

## Why

The warm paper and the blue accent did not sit well together, and the accent also marked things
that are not links, so blue did not reliably mean "follow this".

## What we gave up

- The warm, printed feel of the paper ground.
- Colour on status: "dicabut" and "berlaku" now differ only in their words.
- The amber fill that made an older version's notice stand out.
