import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createEffect, onSettled } from "solid-js";

import { foldAtTop, keepInView } from "../lib/fold-motion.ts";
import { SKIPPED_BOX, useSkippedSizes } from "../lib/fold-sizes.ts";
import { holdHash, repeatedHash, whenInPage } from "../lib/hash-landing.ts";
import { keepReadingPlace } from "../lib/reading-place-memory.ts";
import { collapse } from "../styles/collapse.ts";
import { css } from "../styles/css.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const CLOSED = ":not([open])";
const HEAD_HOVER = ":hover";
const VIEW_TOP = 100;

// WARNING: `top` must not skip a closed fold, or its placeholder height shows as empty space; `contain` keeps the heading in place when it closes.
const styles = stylex.create({
  top: {
    containIntrinsicSize: {
      [CLOSED]: "none",
      default: "none auto 60rem",
    },
    contain: "layout paint style",
    contentVisibility: {
      [CLOSED]: "visible",
      default: "auto",
    },
    scrollMarginBlockStart: size.readingBar,
  },
  summary: {
    borderRadius: size.radius,
    listStyle: "none",
    cursor: "pointer",
    display: "block",
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    paddingInlineEnd: space.s6,
    position: "relative",
  },
  chevron: {
    blockSize: 16,
    color: {
      default: color.textMuted,
      [stylex.when.ancestor(HEAD_HOVER, foldHead)]: color.text,
    },
    display: "inline-block",
    inlineSize: 16,
    insetInlineEnd: 0,
    marginBlockStart: "calc((1lh - 16px) / 2)",
    position: "absolute",
    transform: {
      default: "rotate(-90deg)",
      [stylex.when.ancestor(CLOSED, fold)]: "rotate(90deg)",
    },
    "::before": {
      blockSize: 7,
      borderBlockEndColor: "currentColor",
      borderBlockEndStyle: "solid",
      borderBlockEndWidth: 1.6,
      borderInlineEndColor: "currentColor",
      borderInlineEndStyle: "solid",
      borderInlineEndWidth: 1.6,
      content: '""',
      inlineSize: 7,
      insetBlockStart: 4.5,
      insetInlineStart: 2,
      position: "absolute",
      transform: "rotate(-45deg)",
    },
  },
  ahead: { transform: "none" },
});

/**
 * The arrow at the right end of a fold's heading, so every heading starts on the text's left edge:
 * down while the fold is closed, up while it is open. Its `<summary>` keeps the room for it.
 */
export const FoldChevron = () => (
  <span class={css(styles.chevron, collapse.turn)} aria-hidden="true" />
);

/** The same arrow pointing right, at the end of a heading that leads to a page of its own. */
export const LeadChevron = () => (
  <span class={css(styles.chevron, styles.ahead)} aria-hidden="true" />
);

/** A native `<details>` that is open in the HTML and folds with no script of its own. The browser opens it when find-in-page or a link lands inside. */
export const Fold = (props: {
  id?: string;
  top?: boolean;
  /** The fold is a BAB, which a reader can have alone on the page (`LawText`). */
  chapter?: boolean;
  num?: string;
  class?: string;
  head: JSX.Element;
  children: JSX.Element;
}) => (
  <details
    open
    id={props.id}
    data-fold
    {...(props.top === true ? { [SKIPPED_BOX]: "" } : {})}
    data-chapter={props.chapter === true ? "" : undefined}
    data-num={props.num}
    class={[css(fold, props.top === true && styles.top), props.class]}
  >
    <summary class={css(styles.summary, foldHead)}>{props.head}</summary>
    {props.children}
  </details>
);

const folds = () =>
  document.querySelectorAll<HTMLDetailsElement>("details[data-fold]");

/** "Tutup semua" and "Buka semua". */
export const setAllFolds = (open: boolean) => {
  keepInView(foldAtTop(VIEW_TOP), () => {
    for (const details of folds()) {
      details.open = open;
    }
  });
};

// WARNING: Chromium (checked 2026-12-14) opens the closed chapter around a hash itself, but not the fold of the pasal whose id sits in its visible summary.
const openAround = (target: Element) => {
  for (
    let node: Element | null =
      target.closest("summary")?.parentElement ?? target;
    node !== null;
    node = node.parentElement
  ) {
    if (node instanceof HTMLDetailsElement && !node.open) {
      node.open = true;
    }
  }
};

const revealTarget = (target: Element) => {
  openAround(target);
  holdHash(target, revealTarget);
};

/** Opens the folds around the target of a hash and holds it in view, once it is in the page. Returns what ends the wait. */
export const landOnHash = (hash: string) => {
  const id = decodeURIComponent(hash.slice(1));

  return id === "" ? undefined : whenInPage(id, revealTarget);
};

const landAgain = (event: MouseEvent) => {
  const link =
    event.target instanceof Element ? event.target.closest("a[href]") : null;

  const plain =
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

  const id =
    plain && link instanceof HTMLAnchorElement
      ? repeatedHash(link.href, location.href)
      : undefined;

  if (id !== undefined) {
    event.preventDefault();
    whenInPage(id, revealTarget);
  }
};

/** One listener each for the whole text, whatever its length. */
export const useFolds = (
  options: {
    scheduleOn?: () => readonly (object | undefined)[];
  } = {}
) => {
  const router = useLocation();

  createEffect(
    () => router.hash,
    (hash) => landOnHash(hash)
  );

  onSettled(() => {
    document.addEventListener("click", landAgain, { capture: true });
    const forget = keepReadingPlace(openAround);

    return () => {
      document.removeEventListener("click", landAgain, { capture: true });
      forget();
    };
  });

  useSkippedSizes(options);
};
