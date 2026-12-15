import * as stylex from "@stylexjs/stylex";

import { color, font, media, size, space } from "./tokens.stylex.ts";

/** The measure and the headings that the parts of the law text share. */
export const lawText = stylex.create({
  measure: { maxInlineSize: size.measure },
  chapter: {
    marginBlock: `${space.s7} ${space.s3}`,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    fontFamily: font.ui,
    fontSize: {
      default: size.xl,
      [media.phone]: size.lg,
    },
    fontWeight: 600,
    lineHeight: 1.3,
    paddingBlockStart: space.s4,
    position: "relative",
  },
  part: {
    marginBlock: `${space.s6} ${space.s2}`,
    borderBlockStartStyle: "none",
    fontSize: {
      default: size.lg,
      [media.phone]: size.md,
    },
    paddingBlockStart: 0,
  },
  headingSub: {
    display: "inline",
  },
  articleHeading: {
    marginBlock: `${space.s5} ${space.s2}`,
    fontFamily: font.ui,
    fontSize: {
      default: size.md,
      [media.phone]: size.base,
    },
    fontWeight: 600,
    position: "relative",
  },
});
