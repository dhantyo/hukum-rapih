import * as stylex from "@stylexjs/stylex";

import { color, size, space } from "./tokens.stylex.ts";

/** A one-line text field of the interface (the header's search, "Ke pasal"): `--tap` high like the buttons beside it. */
export const field = stylex.create({
  base: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s2,
    paddingInline: space.s3,
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    fontSize: size.sm,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    "::placeholder": { color: color.textMuted },
  },
});
