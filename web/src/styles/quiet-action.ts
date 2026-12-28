import * as stylex from "@stylexjs/stylex";

import { color, size, space } from "./tokens.stylex.ts";

/** An action without an outline, an icon and a word in muted ink, for a `<button>` or a link that acts as one. */
export const quietAction = stylex.create({
  base: {
    font: "inherit",
    padding: 0,
    borderRadius: size.radius,
    borderWidth: 0,
    gap: space.s2,
    textDecoration: "none",
    alignItems: "center",
    backgroundColor: "transparent",
    color: { default: color.textMuted, ":hover": color.text },
    cursor: "pointer",
    display: "inline-flex",
    fontSize: size.sm,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
});
