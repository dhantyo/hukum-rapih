# 0043 The comparer compares two versions

Date: 2026-12-14 · Decided by: the operator; change by Claude

Supersedes in part [0017](0017-one-comparer.md) (the columns, their layout and the chooser),
[0018](0018-compare-in-the-browser.md) (one pair file for each two neighbouring columns) and the
address of [0042](0042-javascript-is-required.md) (`?v=a,b,c`).

## What

A comparison is always exactly two versions, side by side. The reader's task is one: see what
changed between two versions. A reader who wants a third compares two at a time and swaps.

- **Address.** `?v=a,b` names the two versions, left then right, in the order typed. `?v=a` is
  that version against the one before it (the first against the next); no `v` is the first against
  the latest. A `v` with three or more ids is an unknown selection: the page shows no comparison
  and says the version is not known, as it does for any unknown id. The schema (`compareVersions`
  in `lib/schemas.ts`) and `pickColumns` both stop at two.
- **Mapping.** `ColumnSelection` holds a fixed `[left, right]` pair or nothing. `pairOf` names the
  one published pair, older version first (null for none, or for the same version twice).
  `compareColumns` takes that one pair; a `CompareRow` has exactly two `cells` and a `merged` run.
  `server/comparison.ts` and `lib/browser-comparison.ts` fetch one pair file.
- **Chooser.** Two version pickers, one swap link between them, and a grip on each. The drag and
  the glide stay as readers know them: a pill dragged past the other, or the swap link, glides
  both pills and both text columns to their swapped places (the column not held fades while they
  cross), then loads the new order. With two there is nothing to reorder, only a swap, so it is
  one function (`lib/column-swap.ts`) with one offset for the pills and one for the text columns,
  written as CSS variables read by `styles/column-slide.ts` and the pills.
- **Removed.** Add column, remove column and the stacked layout of a crowded chooser; the "Semua
  versi" quick choice; the many-column block (`Stack`, the column names and the basis note
  "dibanding ..." of `lib/column-basis.ts`); the sideways grid for three or more (`columnsStyle`,
  `columnsWidth`: two columns keep their width through `styles/pair-columns.stylex.ts`);
  `lib/column-order.ts` and `components/column-parts.tsx` (ui-sdk `createReorder` over a list of
  n, with its announcements); `lib/column-shift.ts` and `lib/text-slide.ts` (geometry, a diff of
  layouts, the registries of text columns and the per-frame pill follower); six sets of shift, dim
  and glide variables; `CompareIndex.labels`.

## Why

Columns beyond two cost about 1,700 lines of drag, glide and grid code, a pair file for every
two neighbours, a rule for what each column is marked against, and a note and headings to explain
that rule. Nobody asked for three columns; the one task, comparing two versions, needs none of it.
With two columns every one of those pieces has a closed form: one pair, two cells, a swap.

## What we gave up

- Three or more columns at once, and the links to them (the "Semua versi" quick choice).
- Moving a column with the keyboard on its grip (Space and the arrows). The swap link does the
  same and is a link; the grip is for the pointer only, so it is out of the tab order and hidden
  from screen readers. It is hand-built, against the ui-sdk rule, because ui-sdk's `createReorder`
  orders a list of n and a drag between two pills is one boolean.
- Taking hold of a pill again while a glide is playing: a drop or swap in flight finishes first.

## Amended 2026-12-15: the swap does not glide

Decided by: the operator; change by Claude. The glide of the two text columns when "Tukar kolom" is
pressed (0.32 s, with the columns measured and the navigation delayed by the same time) is removed:
`lib/column-swap.ts`, `styles/column-slide.ts`, `styles/column-shift.stylex.ts`, the `data-cmp-column`
marks and the `glideEasing` token. "Tukar kolom" is a plain link to the swapped `?v=`, so the columns
change places at once, a keyboard press is the same as a click, and there is no state in flight. The
"Taking hold of a pill again while a glide is playing" line above no longer applies.
