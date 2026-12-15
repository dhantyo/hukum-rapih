import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { onSettled } from "solid-js";

import { foldAtTop, keepInView } from "../lib/fold-motion.ts";
import { SKIPPED_BOX, useSkippedSizes } from "../lib/fold-sizes.ts";
import { collapse } from "../styles/collapse.ts";
import { css } from "../styles/css.ts";
import { fold, foldHead } from "../styles/markers.stylex.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const CLOSED = ":not([open])";
const HEAD_HOVER = ":hover";
const VIEW_TOP = 100;
const WIDE = "@media (min-width: 961px)";

const styles = stylex.create({
  top: {
    containIntrinsicSize: "none auto 60rem",
    contentVisibility: "auto",
    marginInlineStart: { [WIDE]: `calc(-1 * ${space.s6})`, default: null },
    paddingInlineStart: { [WIDE]: space.s6, default: null },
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
    position: "relative",
  },
  chevron: {
    alignSelf: "flex-start",
    blockSize: 16,
    color: {
      default: color.textMuted,
      [stylex.when.ancestor(HEAD_HOVER, foldHead)]: color.accent,
    },
    display: "inline-block",
    inlineSize: 16,
    insetInlineStart: {
      default: `calc(-1 * ${space.s6})`,
      [media.tablet]: "auto",
    },
    marginBlockStart: "calc((1lh - 16px) / 2)",
    marginInlineEnd: { default: null, [media.tablet]: space.s1 },
    position: { default: "absolute", [media.tablet]: "relative" },
    transform: {
      default: "rotate(90deg)",
      [stylex.when.ancestor(CLOSED, fold)]: "none",
    },
    verticalAlign: { default: null, [media.tablet]: "top" },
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
  flexItem: { marginInlineEnd: 0 },
});

/** The arrow hanging in the left margin of a fold's heading (before the text on narrow screens). */
export const FoldChevron = (props: { flexItem?: boolean }) => (
  <span
    class={css(
      styles.chevron,
      collapse.turn,
      props.flexItem === true && styles.flexItem
    )}
    aria-hidden="true"
  />
);

/** A native `<details>` that is open in the HTML and folds with no script of its own. The browser opens it when find-in-page or a link lands inside. */
export const Fold = (props: {
  id?: string;
  top?: boolean;
  num?: string;
  compared?: boolean;
  class?: string;
  head: JSX.Element;
  children: JSX.Element;
}) => (
  <details
    open
    id={props.id}
    data-fold
    {...(props.top === true ? { [SKIPPED_BOX]: "" } : {})}
    data-num={props.num}
    data-compared={props.compared === true ? "" : undefined}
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
const revealHash = () => {
  const id = decodeURIComponent(location.hash.slice(1));

  const target =
    id === "" ? null : document.querySelector(`#${CSS.escape(id)}`);

  if (target === null) {
    return;
  }

  let changed = false;

  for (
    let node: Element | null =
      target.closest("summary")?.parentElement ?? target;
    node !== null;
    node = node.parentElement
  ) {
    if (node instanceof HTMLDetailsElement && !node.open) {
      node.open = true;
      changed = true;
    }
  }

  if (changed) {
    target.scrollIntoView();
  }
};

/** One listener each for the whole text, whatever its length. */
export const useFolds = (
  options: {
    scheduleOn?: () => readonly (object | undefined)[];
    resetOn?: () => boolean | undefined;
  } = {}
) => {
  onSettled(() => {
    revealHash();
    window.addEventListener("hashchange", revealHash);

    return () => {
      window.removeEventListener("hashchange", revealHash);
    };
  });

  useSkippedSizes(options);
};
