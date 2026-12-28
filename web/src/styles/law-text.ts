import * as stylex from "@stylexjs/stylex";

import { color, font, media, size, space } from "./tokens.stylex.ts";

/** The measure and the headings that the parts of the law text share. */
export const lawText = stylex.create({
  measure: { maxInlineSize: size.measure },
  chapter: {
    marginBlock: `0 ${space.s3}`,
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
  },
  /** On a chapter heading in a `<summary>`: its rule runs under the arrow, to the text's end edge. */
  chapterFoldHead: {
    marginInlineEnd: `calc(-1 * ${space.s6})`,
    paddingBlockEnd: space.s1,
    paddingInlineEnd: space.s6,
  },
  part: {
    marginBlock: `${space.s3} ${space.s2}`,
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
    marginBlock: `${space.s3} ${space.s2}`,
    fontFamily: font.ui,
    fontSize: {
      default: size.md,
      [media.phone]: size.base,
    },
    fontWeight: 600,
  },
});
