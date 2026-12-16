import * as stylex from "@stylexjs/stylex";

import { css } from "./css.ts";
import { color, size } from "./tokens.stylex.ts";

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
});

export const linkClass = css(linkStyles.base);
