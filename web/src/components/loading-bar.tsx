import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { useAfterDelay } from "../lib/delayed.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, size } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const sweep = stylex.keyframes({
  from: { transform: "translateX(-100%)" },
  to: { transform: "translateX(250%)" },
});

const styles = stylex.create({
  status: {
    insetInline: 0,
    overflow: "hidden",
    blockSize: 3,
    insetBlockStart: size.header,
    pointerEvents: "none",
    position: "fixed",
    zIndex: 16,
  },
  line: {
    animationDuration: "1.1s",
    animationIterationCount: "infinite",
    animationName: { default: sweep, [motion.reduced]: "none" },
    animationTimingFunction: "ease-in-out",
    backgroundColor: color.accent,
    blockSize: "100%",
    inlineSize: { default: "40%", [motion.reduced]: "100%" },
  },
});

/** A thin line under the header while something loads. It appears only after `LOADING_DELAY_MS`,
 * so a fast navigation shows nothing; the `<output>` is always there so a screen reader hears
 * "Memuat" when it fills. Reduced motion gets a still line. */
export const LoadingBar = (props: { active: boolean }) => {
  const shown = useAfterDelay(() => props.active);

  return (
    <output class={css(styles.status)}>
      <Show when={shown()}>
        <span class={css(accessibility.visuallyHidden)}>Memuat</span>
        <div class={css(styles.line)} aria-hidden="true" />
      </Show>
    </output>
  );
};
