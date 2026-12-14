import * as stylex from "@stylexjs/stylex";

import { slide } from "./column-shift.stylex.ts";
import { motion } from "./motion.stylex.ts";

const SLIDING = ":is([data-cmp-sliding])";
const PROPERTIES = "translate, opacity";

const styles = stylex.create({
  column0: {
    opacity: { default: 1, [stylex.when.ancestor(SLIDING)]: slide.dim0 },
    transitionDuration: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: slide.glide,
    },
    transitionProperty: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: PROPERTIES,
    },
    transitionTimingFunction: motion.glideEasing,
    translate: { default: "none", [stylex.when.ancestor(SLIDING)]: slide.text },
  },
  column1: {
    opacity: { default: 1, [stylex.when.ancestor(SLIDING)]: slide.dim1 },
    transitionDuration: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: slide.glide,
    },
    transitionProperty: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: PROPERTIES,
    },
    transitionTimingFunction: motion.glideEasing,
    translate: {
      default: "none",
      [stylex.when.ancestor(SLIDING)]: `calc(${slide.text} * -1)`,
    },
  },
});

/**
 * The style that lets the left (0) or the right (1) text column move with its version's pill
 * while the reader moves it (`lib/column-swap.ts` sets the values). Mark the element with
 * `data-cmp-column` so the swap can find where the column is.
 */
export const slidingColumn = (column: 0 | 1) =>
  column === 0 ? styles.column0 : styles.column1;
