import * as stylex from "@stylexjs/stylex";

import { motion } from "./motion.stylex.ts";
import { color, size, space } from "./tokens.stylex.ts";

/** The one button of the site, for a `<button>` or a link that acts as one: a hairline outline that takes the accent ink on hover, pressed down on click. */
export const button = stylex.create({
  base: {
    font: "inherit",
    borderColor: { default: color.lineStrong, ":hover": color.accent },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s2,
    paddingInline: space.s4,
    textDecoration: "none",
    transition: {
      default: "background-color 0.1s, border-color 0.1s, color 0.1s",
      [motion.reduced]: "none",
    },
    alignItems: "center",
    backgroundColor: {
      default: color.background,
      ":hover": color.backgroundSubtle,
    },
    boxSizing: "border-box",
    color: { default: color.text, ":hover": color.accent },
    cursor: "pointer",
    display: "inline-flex",
    fontSize: size.sm,
    fontWeight: 600,
    justifyContent: "center",
    lineHeight: 1.2,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    translate: { default: null, ":active": "0 1px" },
  },
});
