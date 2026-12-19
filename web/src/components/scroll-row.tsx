import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { onSettled, Show } from "solid-js";

import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const VISIBLE = ":is([data-visible])";
const DRAGGING = ":is([data-dragging])";
const SCROLLBAR_SIZE = "0.6rem";

const styles = stylex.create({
  root: { position: "relative" },
  viewport: {
    scrollbarWidth: "none",
  },
  head: {
    "--scroll-area-overflow-x-start": "inherit",
    overflow: "clip",
    backgroundColor: color.background,
    display: "block",
    position: "sticky",
    zIndex: 2,
    top: { default: size.header, [media.tablet]: 0 },
  },
  headTrack: {
    "--scroll-area-overflow-x-start": "inherit",
    translate: "calc(-1 * var(--scroll-area-overflow-x-start, 0px)) 0",
  },
  rail: {
    blockSize: SCROLLBAR_SIZE,
    marginBlockStart: space.s1,
    position: "sticky",
    zIndex: 3,
    bottom: 0,
  },
  bar: {
    borderRadius: size.radius,
    transition: "opacity 0.15s ease",
    blockSize: SCROLLBAR_SIZE,
    opacity: { [VISIBLE]: 1, default: 0 },
  },
  thumb: {
    borderRadius: size.radius,
    backgroundColor: {
      [DRAGGING]: color.text,
      default: color.lineStrong,
    },
    blockSize: "100%",
  },
});

/**
 * A row of columns that keep a readable width and scroll sideways when they do not fit, in a
 * ui-sdk scroll area: the browser still scrolls (wheel, Shift and wheel, touch, keys and
 * find-in-page), the area adds a styled bar held at the bottom of the window. `minWidth` is the width the columns need side by side, so a row
 * that fits never scrolls. `head` is a header row, kept under the site header while the rows scroll
 * down and carried sideways with them. `startAtEnd` opens it scrolled to its right end, where the
 * newest columns are.
 */
export const ScrollRow = (props: {
  label: string;
  minWidth: string;
  head?: () => JSX.Element;
  class?: string;
  startAtEnd?: boolean;
  children: JSX.Element;
}) => {
  let viewport!: HTMLElement;

  onSettled(() => {
    if (props.startAtEnd === true) {
      viewport.scrollLeft = viewport.scrollWidth;
    }
  });

  return (
    <ScrollArea type="auto" class={[css(styles.root), props.class]}>
      <Show when={props.head}>
        {(renderHead) => (
          <div class={css(styles.head)}>
            <div
              class={css(styles.headTrack)}
              style={{ "min-inline-size": props.minWidth }}
            >
              {renderHead()()}
            </div>
          </div>
        )}
      </Show>
      <ScrollAreaViewport
        ref={(element: HTMLElement) => {
          viewport = element;
        }}
        render={(attributes) => <section {...attributes} />}
        aria-label={props.label}
        class={css(styles.viewport)}
      >
        <ScrollAreaContent>
          <div style={{ "min-inline-size": props.minWidth }}>
            {props.children}
          </div>
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <div class={css(styles.rail)}>
        <ScrollAreaScrollbar orientation="horizontal" class={css(styles.bar)}>
          <ScrollAreaThumb class={css(styles.thumb)} />
        </ScrollAreaScrollbar>
      </div>
    </ScrollArea>
  );
};
