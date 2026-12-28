import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createSignal, onSettled, Show } from "solid-js";
import ArrowUp from "~icons/ph/arrow-up";

import { useHydrated } from "../lib/after-hydration.ts";
import { asksForChapter } from "../lib/chapter-reading.ts";
import { pasalAddress } from "../lib/paths.ts";
import { scrollToTop, watchScrollTop } from "../lib/scroll-top.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { media, size, space } from "../styles/tokens.stylex.ts";

const SHOWN = ":is([data-shown])";
const ICON = "1.25rem";
const LABEL = "Ke atas";

const styles = stylex.create({
  root: {
    padding: 0,
    transition: {
      default: `opacity ${motion.collapseDuration} ${motion.collapseEasing}, transform ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
    blockSize: size.tap,
    display: { default: "none", [media.tablet]: "inline-flex" },
    inlineSize: size.tap,
    insetBlockEnd: space.s5,
    insetInlineEnd: space.s4,
    opacity: { [SHOWN]: 1, default: 0 },
    pointerEvents: { [SHOWN]: "auto", default: "none" },
    position: "fixed",
    transform: { [SHOWN]: "none", default: `translateY(${space.s2})` },
    zIndex: 10,
  },
  abovePager: {
    insetBlockEnd: `calc(${size.tap} + ${space.s6} + ${space.s2})`,
  },
  icon: { blockSize: ICON, flexShrink: 0, inlineSize: ICON },
});

const Button = () => {
  const location = useLocation();
  const [shown, setShown] = createSignal(false);

  onSettled(() =>
    watchScrollTop((next) => {
      setShown(next);
    })
  );

  return (
    <button
      type="button"
      class={css(
        button.base,
        styles.root,
        (pasalAddress(location.pathname) !== undefined ||
          asksForChapter(location.search)) &&
          styles.abovePager
      )}
      aria-label={LABEL}
      title={LABEL}
      data-shown={shown() ? "" : undefined}
      inert={!shown()}
      onClick={scrollToTop}
    >
      <ArrowUp class={css(styles.icon)} aria-hidden="true" />
    </button>
  );
};

/** A floating "Ke atas" button, once the page has been scrolled past a viewport. It renders nothing until the page has hydrated, so the prerendered HTML is the same with or without it. Where one pasal or BAB is shown it stands above the bar with the next one. */
export const ScrollTopButton = () => {
  const ready = useHydrated();

  return (
    <Show when={ready()}>
      <Button />
    </Show>
  );
};
