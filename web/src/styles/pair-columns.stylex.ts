import * as stylex from "@stylexjs/stylex";

/** The two columns of a comparison that keep a readable width and scroll sideways instead of giving way. */
export const pairColumns = stylex.defineConsts({
  gap: "1rem",
  grid: "repeat(2, minmax(17rem, 1fr))",
  width: "calc(2 * 17rem + 1rem)",
});
