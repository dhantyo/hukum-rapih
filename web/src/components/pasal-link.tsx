import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { foldSlot } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";

const HEAD_HOVER = ":has(> details > summary:hover)";

const styles = stylex.create({
  link: {
    textDecoration: "none",
    color: { default: color.textMuted, ":hover": color.accent },
    fontFamily: font.ui,
    fontSize: size.sm,
    fontWeight: 400,
    insetBlockStart: 0,
    insetInlineEnd: space.s6,
    lineHeight: 1.25,
    opacity: {
      default: 0,
      ":focus-visible": 1,
      [stylex.when.ancestor(HEAD_HOVER, foldSlot)]: 1,
      ":hover": 1,
    },
    position: "absolute",
    zIndex: 1,
  },
  belowFirst: { insetBlockStart: space.s2 },
  belowHeading: { insetBlockStart: space.s5 },
});

/**
 * "#" over the right end of a pasal heading, just before its fold arrow, shown when the pointer is on the heading or the link,
 * and on focus: a link to the pasal. It comes just before the fold, never inside its `<summary>`.
 * A top-level fold contains its layout, which keeps the heading's top margin inside it, so the
 * link starts that far down (the margins of `lawText.articleHeading` and `firstArticle`).
 */
export const PasalLink = (props: {
  num: string;
  target?: string;
  top: boolean;
  first: boolean;
}) => (
  <Show when={props.target}>
    {(target) => (
      <a
        class={css(
          linkStyles.base,
          styles.link,
          props.top && props.first && styles.belowFirst,
          props.top && !props.first && styles.belowHeading
        )}
        href={`#${target()}`}
        target="_self"
        aria-label={`Tautan ke Pasal ${props.num}`}
      >
        #
      </a>
    )}
  </Show>
);
