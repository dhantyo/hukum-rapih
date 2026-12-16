import * as stylex from "@stylexjs/stylex";
import { createEffect, createSignal, Show, untrack } from "solid-js";

import {
  LOADING_GRACE_MS,
  LOADING_HIDE_DELAY_MS,
  LOADING_RESET_DELAY_MS,
  scaleOf,
  wasShown,
} from "../lib/loading-phase.ts";
import type { LoadingPhase } from "../lib/loading-phase.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const fill = stylex.keyframes({
  "0%": { opacity: 0, transform: "scaleX(0)" },
  "1.9%": { opacity: 0, transform: "scaleX(0)" },
  "2%": { opacity: 1, transform: "scaleX(0)" },
  "6.9%": { opacity: 1, transform: "scaleX(0.295)" },
  "11.8%": { opacity: 1, transform: "scaleX(0.5)" },
  "21.6%": { opacity: 1, transform: "scaleX(0.705)" },
  "41.2%": { opacity: 1, transform: "scaleX(0.844)" },
  "100%": { opacity: 1, transform: "scaleX(0.937)" },
});

const appear = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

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
    opacity: 0,
    transform: "scaleX(0)",
    transformOrigin: "left",
    transitionProperty: "transform, opacity",
    transitionTimingFunction: "linear",
  },
  filling: {
    animationDuration: { default: "10.2s", [motion.reduced]: "0.2s" },
    animationFillMode: "both",
    animationName: { default: fill, [motion.reduced]: appear },
    animationTimingFunction: {
      default: "linear",
      [motion.reduced]: "steps(1, end)",
    },
  },
  finishing: {
    opacity: 1,
    transitionDuration: { default: "0.1s", [motion.reduced]: "0s" },
  },
  fading: {
    opacity: 0,
    transitionDuration: { default: "0.4s", [motion.reduced]: "0s" },
  },
});

/**
 * A thin line at the top of the page for a wait, timed like Nuxt's loading indicator: nothing for
 * the first 200 ms, then it fills toward the end, jumps to the end when the wait is over, stays
 * 500 ms and fades. The fill is a CSS animation, so it runs while the page is busy and it is in
 * the server's HTML when `active` is true at first (a prerendered comparison, which freezes the
 * page while it starts). The `<output>` is always there so a screen reader hears "Memuat" when
 * it fills.
 */
export const LoadingBar = (props: { active: boolean; initial?: boolean }) => {
  const [phase, setPhase] = createSignal<LoadingPhase>(
    untrack(() => (props.active || props.initial === true ? "filling" : "idle"))
  );

  let line: HTMLDivElement | undefined;
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const settle = (from: number) => {
    if (line === undefined) {
      return;
    }

    line.style.transform = `scaleX(${from})`;
    setPhase("finishing");
    requestAnimationFrame(() => {
      if (line !== undefined) {
        line.style.transform = "scaleX(1)";
      }
    });
    timer = setTimeout(() => {
      setPhase("fading");
      timer = setTimeout(() => {
        setPhase("idle");
        line?.style.removeProperty("transform");
      }, LOADING_RESET_DELAY_MS);
    }, LOADING_HIDE_DELAY_MS);
  };

  createEffect(
    () => props.active,
    (on) => {
      clearTimeout(timer);

      if (on) {
        if (phase() !== "filling") {
          line?.style.removeProperty("transform");
          startedAt = performance.now();
          setPhase("filling");
        }

        return;
      }

      if (phase() !== "filling") {
        return;
      }

      if (line === undefined || !wasShown(startedAt, performance.now())) {
        setPhase("idle");

        return;
      }

      timer = setTimeout(() => {
        if (line !== undefined) {
          settle(scaleOf(getComputedStyle(line).transform));
        }
      }, LOADING_GRACE_MS);
    }
  );

  return (
    <output class={css(styles.status)}>
      <Show when={phase() === "filling"}>
        <span class={css(accessibility.visuallyHidden)}>Memuat</span>
      </Show>
      <div
        class={css(
          styles.line,
          phase() === "filling" && styles.filling,
          phase() === "finishing" && styles.finishing,
          phase() === "fading" && styles.fading
        )}
        aria-hidden="true"
        ref={(element) => {
          line = element;
        }}
      />
    </output>
  );
};
