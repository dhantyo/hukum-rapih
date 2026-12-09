import * as stylex from "@stylexjs/stylex";

/**
 * How much of the site header covers the top of the window right now: its height while it is
 * pinned, else 0. `underHeader.offset` (`styles/under-header.ts`) sets and glides it on the header
 * and on each element that sticks under it. The literal name lets `transition` name it.
 */
export const headerOffset = stylex.defineVars({
  "--header-shown": stylex.types.length("0px"),
});
