import * as stylex from "@stylexjs/stylex";

/**
 * Where the two compared columns are while they trade places (`lib/column-swap.ts` writes them on
 * `<html>`, `styles/column-slide.ts` reads them): how far the left text column is moved sideways
 * (the right one moves the same way back), and how long the change of place takes.
 */
export const slide = stylex.defineVars({
  text: "0px",
  glide: "0s",
});
