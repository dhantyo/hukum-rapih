import * as stylex from "@stylexjs/stylex";

import { css } from "./css.ts";
import { color, size } from "./tokens.stylex.ts";

/** Links read as ink with a hairline underline; the pointer turns them red and thickens the line. */
export const linkStyles = stylex.create({
  base: {
    borderRadius: size.radius,
    color: { default: color.text, ":hover": color.accent },
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    textDecorationColor: { default: color.lineStrong, ":hover": color.accent },
    textDecorationThickness: { default: 1, ":hover": 2 },
    textUnderlineOffset: "0.18em",
  },
});

export const linkClass = css(linkStyles.base);
