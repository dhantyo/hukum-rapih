import * as stylex from "@stylexjs/stylex";

export const timelineItem = stylex.defineMarker();

/** On a folding `<details>`. Its parts read `:not([open])` through `stylex.when.ancestor`, which
 * is exact for any part you can see: a part under a closed ancestor is hidden, so the only closed
 * `<details>` that can match a visible part is its own. */
export const fold = stylex.defineMarker();

/** On the clickable head of a fold, so a part inside it can react to the pointer. */
export const foldHead = stylex.defineMarker();

/** On the wrapper of a fold that has a control over its head, outside the `<summary>`, so the control can react to the pointer on the head. */
export const foldSlot = stylex.defineMarker();

/** On a comparison wrapper whose "Yang berubah saja" toggle (`data-cmp-only-on`) hides unchanged pasal, and whose filter by pasal (`data-cmp-narrowed`) hides the BAB. */
export const onlyChanged = stylex.defineMarker();

/** On a ui-sdk `ScrollArea` root, so its scrollbar can take room only while the content scrolls sideways. */
export const scrollsSideways = stylex.defineMarker();

/** On the right rail of a document page (`data-rail`), so what it holds, the version strip, can run down it instead of across. */
export const rail = stylex.defineMarker();

/** On the trigger of a disclosure, so its chevron can turn while the panel is open. */
export const disclosure = stylex.defineMarker();
