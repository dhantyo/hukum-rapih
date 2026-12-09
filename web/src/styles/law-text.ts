import * as stylex from "@stylexjs/stylex";

import { color, font, media, size, space } from "./tokens.stylex.ts";

const ASLI = ':is([data-format="asli"])';

/** The measure and the headings that the parts of the law text share. */
export const lawText = stylex.create({
  measure: { maxInlineSize: size.measure },
  chapter: {
    marginBlock: {
      default: `${space.s7} ${space.s3}`,
      [stylex.when.ancestor(ASLI)]: `${space.s7} ${space.s4}`,
    },
    borderBlockStartColor: color.line,
    borderBlockStartStyle: {
      default: "solid",
      [stylex.when.ancestor(ASLI)]: "none",
    },
    borderBlockStartWidth: 1,
    fontFamily: {
      default: font.ui,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    fontSize: {
      default: size.xl,
      [media.phone]: size.lg,
      [stylex.when.ancestor(ASLI)]: "1em",
    },
    fontWeight: 600,
    lineHeight: {
      default: 1.3,
      [stylex.when.ancestor(ASLI)]: 1.5,
    },
    paddingBlockStart: {
      default: space.s4,
      [stylex.when.ancestor(ASLI)]: 0,
    },
    position: "relative",
    textAlign: {
      default: null,
      [stylex.when.ancestor(ASLI)]: "center",
    },
  },
  part: {
    marginBlock: {
      default: `${space.s6} ${space.s2}`,
      [stylex.when.ancestor(ASLI)]: `${space.s7} ${space.s4}`,
    },
    borderBlockStartStyle: "none",
    fontSize: {
      default: size.lg,
      [media.phone]: size.md,
      [stylex.when.ancestor(ASLI)]: "1em",
    },
    paddingBlockStart: 0,
  },
  headingSub: {
    display: {
      default: "inline",
      [stylex.when.ancestor(ASLI)]: "block",
    },
  },
  articleHeading: {
    marginBlock: {
      default: `${space.s5} ${space.s2}`,
      [stylex.when.ancestor(ASLI)]: `${space.s6} ${space.s3}`,
    },
    fontFamily: {
      default: font.ui,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    fontSize: {
      default: size.md,
      [media.phone]: size.base,
      [stylex.when.ancestor(ASLI)]: "1em",
    },
    fontWeight: 600,
    lineHeight: {
      default: null,
      [stylex.when.ancestor(ASLI)]: 1.5,
    },
    position: "relative",
    textAlign: {
      default: null,
      [stylex.when.ancestor(ASLI)]: "center",
    },
  },
});
