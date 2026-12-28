import * as stylex from "@stylexjs/stylex";

import { motion } from "./motion.stylex.ts";
import { color, media, size, space } from "./tokens.stylex.ts";

const HEADER_AWAY = stylex.when.ancestor(":has(header[data-hidden])");

/** A row of links that stays under the header while the page scrolls, at the window's top while the header is away, and scrolls sideways when it does not fit. The current link has a line under it. */
export const stickyLinks = stylex.create({
  bar: {
    transition: {
      default: `top ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
    backgroundColor: color.background,
    position: { default: "static", [media.tall]: "sticky" },
    zIndex: 5,
    top: { [HEADER_AWAY]: 0, default: size.header },
  },
  row: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    columnGap: space.s5,
    display: "flex",
    position: "relative",
    scrollbarWidth: "thin",
    overflowX: "auto",
  },
  link: {
    paddingBlock: space.s2,
    textDecoration: "none",
    alignItems: "baseline",
    borderBlockEndColor: { default: "transparent", ":hover": color.lineStrong },
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    boxSizing: "border-box",
    color: color.text,
    columnGap: space.s2,
    display: "inline-flex",
    flexShrink: 0,
    minBlockSize: size.tap,
    outlineOffset: { default: null, ":focus-visible": -3 },
    whiteSpace: "nowrap",
  },
  current: {
    borderBlockEndColor: color.text,
    fontWeight: 600,
  },
});
