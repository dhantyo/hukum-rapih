import * as stylex from "@stylexjs/stylex";
import CaretRight from "~icons/ph/caret-right";

import { css } from "../styles/css.ts";
import { cardLink } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  chevron: {
    transition: { default: "opacity 0.15s", [motion.reduced]: "none" },
    insetInlineEnd: space.s4,
    opacity: {
      default: 0,
      [stylex.when.ancestor(":focus-visible", cardLink)]: 1,
      [stylex.when.ancestor(":hover", cardLink)]: 1,
    },
    position: "absolute",
  },
  foot: { insetBlockEnd: space.s4 },
  middle: {
    insetBlock: 0,
    marginBlock: "auto",
    opacity: {
      default: 0,
      [stylex.when.ancestor(":focus-visible", cardLink)]: 1,
      [stylex.when.ancestor(":hover", cardLink)]: 1,
      "@media (hover: none)": 1,
    },
  },
});

/** The chevron at the right edge of a box, on the line of its facts (`foot`) or halfway down (`middle`), shown under the pointer and on keyboard focus; halfway down also on a touch screen, always. The link needs the `cardLink` marker. */
export const CardChevron = (props: { at: "foot" | "middle" }) => (
  <CaretRight
    class={css(styles.chevron, styles[props.at])}
    width="16"
    height="16"
    aria-hidden="true"
  />
);
