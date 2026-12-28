import * as stylex from "@stylexjs/stylex";

import { color, media, size, space } from "./tokens.stylex.ts";

/** The boxes of the home page and of the everyday topics on `/topik/`: a grid of outlined links, each an icon and a name in the ink with facts in grey under it, whose outline darkens under the pointer. */
export const card = stylex.create({
  grid: {
    margin: 0,
    padding: 0,
    gap: space.s3,
    listStyle: "none",
    display: "grid",
    gridTemplateColumns: {
      [media.phone]: "1fr",
      [media.tablet]: "1fr 1fr",
      default: "repeat(4, 1fr)",
    },
  },
  base: {
    borderColor: { default: color.line, ":hover": color.text },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s3,
    paddingBlock: space.s3,
    paddingInline: space.s4,
    textDecoration: "none",
    alignItems: "center",
    blockSize: "100%",
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    fontWeight: 600,
    minBlockSize: size.tap,
    position: "relative",
  },
  tall: { alignItems: "start" },
  icon: { flexShrink: 0 },
  meta: {
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
    fontWeight: 400,
    marginBlockStart: space.s1,
  },
  /** Facts that may be long keep clear of the chevron. */
  clear: { paddingInlineEnd: `calc(${space.s4} + ${space.s1})` },
});
