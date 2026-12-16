import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { useLoadingProgress } from "../lib/loading-progress.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const styles = stylex.create({
  status: {
    insetInline: 0,
    blockSize: 3,
    insetBlockStart: 0,
    pointerEvents: "none",
    position: "fixed",
    zIndex: 30,
  },
  line: {
    backgroundColor: color.accent,
    blockSize: "100%",
    transformOrigin: "left",
    transitionDuration: { default: "0.1s, 0.4s", [motion.reduced]: "0s" },
    transitionProperty: "transform, opacity",
    transitionTimingFunction: "linear",
  },
});

/** A thin line at the top of the page that fills while something loads, timed like Nuxt's loading
 * indicator (`lib/loading-progress.ts`): nothing for the first 200 ms, then it fills toward 100%,
 * jumps to the end when the wait is over and fades. The `<output>` is always there so a screen
 * reader hears "Memuat" when it fills. */
export const LoadingBar = (props: { active: boolean }) => {
  const { progress, visible } = useLoadingProgress(() => props.active);

  return (
    <output class={css(styles.status)}>
      <Show when={visible()}>
        <span class={css(accessibility.visuallyHidden)}>Memuat</span>
      </Show>
      <div
        class={css(styles.line)}
        aria-hidden="true"
        style={{
          opacity: visible() ? 1 : 0,
          transform: `scaleX(${progress() / 100})`,
        }}
      />
    </output>
  );
};
