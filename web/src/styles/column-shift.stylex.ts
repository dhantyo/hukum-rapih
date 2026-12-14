import * as stylex from "@stylexjs/stylex";

/**
 * Where the two compared columns are while the reader moves a version pill (`lib/column-swap.ts`
 * writes them on `<html>`, `styles/column-slide.ts` reads them): how far the left text column and
 * the left pill are moved sideways (the right one moves the same way back), how faint each text
 * column is, and how long a change of place takes.
 */
export const slide = stylex.defineVars({
  text: "0px",
  pill: "0px",
  dim0: "1",
  dim1: "1",
  glide: "0s",
});
