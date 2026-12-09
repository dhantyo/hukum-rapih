import * as stylex from "@stylexjs/stylex";

import { headerOffset } from "./header-offset.stylex.ts";
import { motion } from "./motion.stylex.ts";
import { size } from "./tokens.stylex.ts";

const PINNED = stylex.when.ancestor(':is([data-header="pinned"])');

/**
 * Gives an element its own `headerOffset`, gliding with the header. Set it only on the header
 * and on what sticks under it, never on `<html>`: an inherited value changed there restyles the
 * whole page on every frame of the glide. An element with its own `transition` repeats this one in it.
 */
export const underHeader = stylex.create({
  offset: {
    [headerOffset["--header-shown"]]: { [PINNED]: size.header, default: "0px" },
    transition: {
      default: `--header-shown ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
  },
});
