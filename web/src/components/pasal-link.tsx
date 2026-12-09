import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { foldHead } from "../styles/markers.stylex.ts";
import { color, font, size } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  link: {
    textDecoration: "none",
    color: { default: color.textMuted, ":hover": color.accent },
    fontFamily: font.ui,
    fontSize: size.sm,
    fontWeight: 400,
    insetBlockStart: 0,
    insetInlineEnd: 0,
    opacity: {
      default: 0,
      [stylex.when.ancestor(":hover", foldHead)]: 1,
      ":focus-visible": 1,
    },
    position: "absolute",
  },
});

/** "#" beside a pasal heading, shown on hover and focus: a link to the pasal. */
export const PasalLink = (props: { num: string; target?: string }) => (
  <Show when={props.target}>
    {(target) => (
      <a
        class={css(linkStyles.base, styles.link)}
        href={`#${target()}`}
        target="_self"
        aria-label={`Tautan ke Pasal ${props.num}`}
      >
        #
      </a>
    )}
  </Show>
);
