# 0090 A model reads every doubtful Perda page, the newer ones too

Date: 2026-12-28 · Decided by the operator; change by Claude

Follows [0085](0085-perda-texts-in-their-own-repository.md), which sends the doubtful pages of Perda to
a model.

## What

- **The model reading goes on past the older Perda.** The pages of Perda from 2011 on that OCR read
  doubtfully are read by a model too, although OCR was already right on more of them.
- The tokens this takes are accepted.
- The reading is paused, at the operator's word, and goes on when the operator says so.

## Why

Perda are finicky: their scans and layouts vary so much that they need a model to read them.

## What we gave up

- Stopping after the Perda from before 2011 and trying the parser first, so that only the pages it
  stumbles on would be read. Claude had suggested this because a newer page gains less from the same
  tokens.
