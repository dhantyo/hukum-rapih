import * as stylex from "@stylexjs/stylex";

export const timelineItem = stylex.defineMarker();

/** On a folding `<details>`. Its parts read `:not([open])` through `stylex.when.ancestor`, which
 * is exact for any part you can see: a part under a closed ancestor is hidden, so the only closed
 * `<details>` that can match a visible part is its own. */
export const fold = stylex.defineMarker();

/** On the clickable head of a fold, so a part inside it can react to the pointer. */
export const foldHead = stylex.defineMarker();

/** On a comparison wrapper whose "Yang berubah saja" toggle hides unchanged pasal. */
export const onlyChanged = stylex.defineMarker();

/** On a draft synopsis section whose "Tampilkan pasal yang sama" toggle shows unchanged rows. */
export const showSame = stylex.defineMarker();
