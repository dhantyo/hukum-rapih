import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { createEffect, onSettled } from "solid-js";

import { keepListPlace, keptListTop } from "../lib/list-place.ts";
import { css } from "../styles/css.ts";
import { color, media, size } from "../styles/tokens.stylex.ts";

const ABOVE_AND_BELOW = "20.5rem";
const COLUMN_HEADS = "4.75rem";
const BAR_WIDTH = "0.6rem";

const styles = stylex.create({
  root: {
    position: "relative",
    "::after": {
      insetInline: 0,
      backgroundColor: color.line,
      blockSize: 1,
      content: '""',
      display: { default: "none", [media.roomy]: "block" },
      position: "absolute",
      bottom: 0,
    },
  },
  under: {
    maxBlockSize: {
      default: null,
      [media.roomy]: `calc(100dvh - ${ABOVE_AND_BELOW} - ${COLUMN_HEADS})`,
    },
  },
  viewport: {
    maxBlockSize: {
      default: null,
      [media.roomy]: `calc(100dvh - ${ABOVE_AND_BELOW})`,
    },
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
    scrollbarWidth: "none",
  },
  rail: {
    insetBlock: 0,
    inlineSize: BAR_WIDTH,
    insetInlineEnd: "-0.85rem",
    position: "absolute",
  },
  bar: { inlineSize: BAR_WIDTH },
  thumb: {
    borderRadius: size.radius,
    backgroundColor: {
      default: color.lineStrong,
      ":is([data-dragging])": color.text,
    },
    inlineSize: "100%",
  },
});

/**
 * A long list in a box as high as the window leaves beside the filters above it and the page links
 * below it, so all three stay in view. On a narrow or low window it has no box: the page scrolls.
 * `address` names the list: another one starts at the top, a return by back at the row it was left.
 */
export const ListScroll = (props: {
  label: string;
  address: string;
  /** Whether the heads of the columns (`ColumnSearch`) stand above the box and take their height from it. */
  hasHeads: boolean;
  /** False while the list still lacks rows, when a kept place cannot be reached yet. */
  isComplete: boolean;
  children: JSX.Element;
}) => {
  let viewport!: HTMLElement;
  let shown: string | undefined;

  createEffect(
    () => ({ address: props.address, isComplete: props.isComplete }),
    ({ address }) => {
      const kept = keptListTop(address);

      if (kept !== undefined || address !== shown) {
        viewport.scrollTop = kept ?? 0;
      }

      shown = address;
    }
  );

  onSettled(() => keepListPlace(viewport, () => shown ?? ""));

  return (
    <ScrollArea type="auto" class={css(styles.root)}>
      <ScrollAreaViewport
        ref={(element: HTMLElement) => {
          viewport = element;
        }}
        render={(attributes) => <section {...attributes} />}
        aria-label={props.label}
        class={css(styles.viewport, props.hasHeads && styles.under)}
      >
        <ScrollAreaContent>{props.children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <div class={css(styles.rail)}>
        <ScrollAreaScrollbar orientation="vertical" class={css(styles.bar)}>
          <ScrollAreaThumb class={css(styles.thumb)} />
        </ScrollAreaScrollbar>
      </div>
    </ScrollArea>
  );
};
