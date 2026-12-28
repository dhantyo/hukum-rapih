import * as stylex from "@stylexjs/stylex";

import { motion } from "./motion.stylex.ts";
import { color, size, space } from "./tokens.stylex.ts";

const rise = stylex.keyframes({
  from: { opacity: 0, translate: "0 0.5rem" },
  to: { opacity: 1, translate: "0 0" },
});

/** The softer shapes of the law chat, the one part of the site with round corners (decision 0088). */
export const chat = stylex.create({
  enter: {
    animationDuration: motion.collapseDuration,
    animationName: { default: rise, [motion.reduced]: "none" },
    animationTimingFunction: motion.collapseEasing,
  },
  focus: {
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  pressable: {
    font: "inherit",
    borderWidth: 0,
    textDecoration: "none",
    transition: {
      default:
        "background-color 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s",
      [motion.reduced]: "none",
    },
    alignItems: "center",
    boxSizing: "border-box",
    cursor: "pointer",
    display: "inline-flex",
  },
  quiet: {
    borderRadius: size.chatPill,
    gap: space.s2,
    paddingBlock: space.s1,
    paddingInline: space.s3,
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    color: { default: color.textMuted, ":hover": color.text },
    fontSize: size.sm,
    fontWeight: 500,
    minBlockSize: size.tap,
  },
  quietIcon: {
    padding: 0,
    inlineSize: size.tap,
    justifyContent: "center",
  },
  icon: {
    blockSize: size.chatIcon,
    flexShrink: 0,
    inlineSize: size.chatIcon,
  },
});
