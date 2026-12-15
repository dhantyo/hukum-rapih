# 0057 The column headers choose the pair

Date: 2026-12-15 · Decided by: the operator; change by Claude

Amended 2026-12-15: the "Pasal" box is gone, one pasal input remains ("Ke pasal" in the contents panel, which jumps). Nothing narrows the rows, `rowIsNamed`, `narrowedCells` and `?pasal=` are removed (an old `?pasal=` is ignored), and "The 'Pasal' box is cheap", the box in the toolbar and the measurements below describe what was.

Supersedes in part [0049](0049-the-strip-chooses-and-the-contents-follow.md) (the strip as the
chooser, "Cepat" quick choices and the header without an eyebrow), [0043](0043-compare-two-versions.md)
(`?v=a` and no `v` as "a version against the one before" or "the first against the latest"; the
quick choices), [0045](0045-one-comparer-for-bills.md) (the same, for bills) and the
entry parts of [0055](0055-comparison-has-its-own-address.md) (the Bandingkan button without a
pair, the strip as a link list in a comparison).

## What

- **Entry.** A reading page offers one button, "Bandingkan": the version being read against the
  original, at `.../bandingkan/?v=<original>,<this>` (`originalLink` in `lib/version-pair.ts`). The
  version being read is always one of the two columns and the older one is on the left. The
  original is the oldest version of the strip that has a text the comparison lists; a version with
  no text is passed over. The original itself has no button (it cannot be compared with itself),
  nor has a page that is not a comparable version (a law with no merged text; the `asli/` text of a
  base law is the original, and so has none; an amending law's own page is not a version of a strip). Bills are the same: the oldest
  document with text against the one read. "The version before" is no longer defined anywhere;
  the "Apa yang berubah di versi ini" and "Bandingkan dengan versi terbaru" links of the first
  design were dropped for this one button, so the pair always carries explicit ids.
- **Choosing the pair.** The two column headers are ui-sdk selects (`ColumnSelect`) that list every
  version of the strip, oldest first. A version with no text is listed disabled with its reason
  ("belum tersedia"); one with text the comparison does not list is disabled with "tidak
  dibandingkan". None is hidden. Picking navigates, replacing the history entry, to `?v=a,b`
  and keeps `?pasal=`. The other column keeps its version and the pair keeps its direction
  (`pairAfterPick`): choosing a later version for the left column of an older-left pair puts the
  other version on the left; choosing the version the other column shows exchanges the columns.
  "Tukar kolom" stays as a plain link.
- **The strip reads, it does not choose.** In a comparison the strip marks the two versions and
  links nowhere: no "kolom kiri" or "kolom kanan" tags, no choice links. `chooseVersion` and what
  only it used (`lib/version-choice.ts`, `Pair` moved to `lib/version-pair.ts`) are deleted, with
  their tests.
- **No quick choices.** The "Cepat" section ("Asli dan terbaru", "Perubahan terakhir") is gone,
  its presets and component with it. The original button and the two selects take its place.
- **The "Pasal" box is cheap.** The comparison's entry list is built once. Every row stays mounted
  and the box hides the rows it does not name with one class per row (`rowIsNamed`); the chapter
  dividers hide through one attribute on the list. Clearing the box does not mount anything.
  The contents panel takes the same filter (`narrowedCells`): it shows the pasal the box names,
  while the whole outline stays mounted under it. `?pasal=`, the hash and scroll behaviour are
  unchanged.
- **Toolbar.** The title and count, "Yang berubah saja", "Tukar kolom", "Tutup", the "Pasal" box and
  the legend.
- **The eyebrow stays.** A comparison hid the eyebrow, so its title stood 23 px higher than the
  reading page's (159 px against 182 px at 1440 px). The title block is now the same on both
  (`DocLayout`); only the subtitle is hidden in a comparison. This replaces the "eyebrow not shown"
  line of 0049.

## Why

The strip chose columns with "kolom kiri" and "kolom kanan" words, quick choices repeated it, and the
reader entered a comparison with a pair they had not chosen. The columns are what the reader looks at,
so their headers are where the pair is chosen; the strip stays a picture of the versions. The "Pasal"
box took about 5 s to clear in the comparison of UU 4/2009 because the list was rebuilt and every row mounted again.

## Measured (dev server, 1440 px, `/uu/4/2009/bandingkan/`, 2026-12-15)

Clearing the "Pasal" box: a long task of 4.7 to 5.3 s before, 63 to 108 ms after. Typing one character
in the box: 150 to 166 ms before, 61 to 73 ms after. The rows stay mounted (about 9,760 nodes) instead
of 353 to 9,768 nodes coming and going. `docs/performance.md` keeps the figures.

## Cost

- A reader who wants the version before a version picks it in the header.
- A merged text of nine collections has a row (the enacting law of a Perppu) that the comparison does
  not list; it is shown disabled ("tidak dibandingkan"). The old chooser mapped the nth point with
  text to the nth version and was wrong for those; the ids now come from `comparedIds`.
- A comparison keeps all its rows in the page while the box hides some: the page is as big when
  narrowed as when it is not.
