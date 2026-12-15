# 0058 A law belongs to the collection it is the base of

Date: 2026-12-15 · Decided by: the operator; change by Claude

## What

`Collections.of(law_id)` (`pipeline/src/hukum_rapih/corpus/koleksi.py`) returns the collection a law is the base of. Only a law that is the base of none gets the first collection that names it as an amendment or a replaced law.

## Why

A law can be in two chains: UU 12/2003 is the base of its own chain (with Perppu 2/2004 and Perppu 1/2006) and the replaced law of UU 10/2008's chain. The first collection in name order won, so UU 12/2003's page showed UU 10/2008's chain with `isBase: false`. The web serves `/uu/<nomor>/<tahun>/<versi>` only for the base of the family a law page shows (`mergedSlug`), so `/uu/12/2003/asli/` and `/uu/12/2003/2004-04-02/` returned 404 while UU 3/1999's strip, which lists UU 12/2003's versions, linked to them.

## What we gave up

UU 12/2003's own strip now shows the 2003 chain, not the later chain it was replaced in. UU 10/2008 is still named by its `revokedBy` link and by the strip of UU 10/2008's own page.
