import * as stylex from "@stylexjs/stylex";

import { css } from "./css.ts";
import { color, size, space } from "./tokens.stylex.ts";

/** Links read in the accent ink with a hairline underline; the pointer thickens the line. */
export const linkStyles = stylex.create({
  base: {
    borderRadius: size.radius,
    color: color.accent,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    textDecorationThickness: { default: 1, ":hover": 2 },
    textUnderlineOffset: "0.18em",
  },
  /** The words that look like the link inside a row or box that is one link as a whole. */
  words: {
    color: color.accent,
    textDecorationLine: "underline",
    textDecorationThickness: 1,
    textUnderlineOffset: "0.18em",
  },
  /** A link on a document page, in the ink of the text around it: the line under it says it is a link. */
  ink: {
    color: "inherit",
    textDecorationColor: {
      default: color.lineStrong,
      ":hover": "currentColor",
    },
  },
  quiet: {
    color: color.textMuted,
    position: "relative",
    "::after": {
      inset: `calc((${size.tap} - 100%) / -2) calc(${space.s1} * -1)`,
      content: '""',
      position: "absolute",
    },
  },
});

export const linkClass = css(linkStyles.base);

/** The links of a document page (decision 0107). */
export const inkLinkClass = css(linkStyles.base, linkStyles.ink);
