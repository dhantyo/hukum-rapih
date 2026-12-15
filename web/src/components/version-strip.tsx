import * as stylex from "@stylexjs/stylex";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { For, Show } from "solid-js";

import type { StripVersion } from "../lib/document-view.ts";
import { lawAddress } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { rail, scrollsSideways } from "../styles/markers.stylex.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const DOT = "0.75rem";
const BAR = "0.4rem";
const VISIBLE = ":is([data-visible])";
const DRAGGING = ":is([data-dragging])";
const OVERFLOWS = ":is([data-overflow-x])";

const IN_RAIL = stylex.when.ancestor(":is([data-rail])", rail);

const styles = stylex.create({
  strip: {
    gap: space.s4,
    alignItems: {
      default: "center",
      [media.shell]: { [IN_RAIL]: "start", default: "center" },
    },
    display: "flex",
    flexDirection: {
      default: "row",
      [media.shell]: { [IN_RAIL]: "column", default: "row" },
    },
    flexWrap: { default: "nowrap", [media.tablet]: "wrap" },
    marginBlockStart: space.s4,
  },
  compare: {
    marginInlineStart: {
      default: "auto",
      [media.tablet]: 0,
      [media.shell]: { [IN_RAIL]: 0, default: "auto" },
    },
  },
  area: { maxInlineSize: "100%", minInlineSize: 0, position: "relative" },
  viewport: { scrollbarWidth: "none" },
  axis: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: {
      default: "row",
      [media.shell]: { [IN_RAIL]: "column", default: "row" },
    },
  },
  rail: {
    blockSize: {
      default: 0,
      [stylex.when.ancestor(OVERFLOWS, scrollsSideways)]: BAR,
    },
    marginBlockStart: {
      default: 0,
      [stylex.when.ancestor(OVERFLOWS, scrollsSideways)]: space.s3,
    },
    position: "relative",
  },
  bar: {
    transition: "opacity 0.15s ease",
    blockSize: BAR,
    opacity: { [VISIBLE]: 1, default: 0 },
  },
  thumb: {
    backgroundColor: { [DRAGGING]: color.accent, default: color.lineStrong },
    blockSize: "100%",
  },
  point: {
    paddingInlineEnd: {
      default: space.s6,
      [media.shell]: { [IN_RAIL]: 0, default: space.s6 },
    },
    position: "relative",
    "::before": {
      backgroundColor: color.lineStrong,
      blockSize: {
        default: 1,
        [media.shell]: { [IN_RAIL]: "auto", default: 1 },
      },
      content: '""',
      inlineSize: {
        default: "auto",
        [media.shell]: { [IN_RAIL]: 1, default: "auto" },
      },
      insetBlockEnd: {
        default: "auto",
        [media.shell]: { [IN_RAIL]: "-50%", default: "auto" },
      },
      insetBlockStart: {
        default: `calc(${DOT} / 2)`,
        [media.shell]: { [IN_RAIL]: "50%", default: `calc(${DOT} / 2)` },
      },
      insetInlineEnd: {
        default: 0,
        [media.shell]: { [IN_RAIL]: "auto", default: 0 },
      },
      insetInlineStart: {
        default: 0,
        [media.shell]: { [IN_RAIL]: `calc(${DOT} / 2)`, default: 0 },
      },
      position: "absolute",
    },
  },
  last: {
    "::before": {
      blockSize: { default: 1, [media.shell]: { [IN_RAIL]: 0, default: 1 } },
      insetBlockEnd: "auto",
      insetInlineEnd: "auto",
    },
  },
  entry: {
    textDecoration: "none",
    alignItems: {
      default: "normal",
      [media.shell]: { [IN_RAIL]: "center", default: "normal" },
    },
    color: color.text,
    columnGap: {
      default: 0,
      [media.shell]: { [IN_RAIL]: space.s2, default: 0 },
    },
    display: "grid",
    gridTemplateColumns: {
      default: "none",
      [media.shell]: { [IN_RAIL]: `${DOT} auto 1fr`, default: "none" },
    },
    minBlockSize: {
      default: "auto",
      [media.shell]: { [IN_RAIL]: size.tap, default: "auto" },
    },
    rowGap: {
      default: space.s1,
      [media.shell]: { [IN_RAIL]: 0, default: space.s1 },
    },
  },
  dot: {
    borderColor: color.lineStrong,
    borderStyle: "solid",
    borderWidth: 1,
    backgroundColor: color.lineStrong,
    blockSize: DOT,
    boxSizing: "border-box",
    inlineSize: DOT,
    position: "relative",
  },
  dotHere: { borderColor: color.accent, backgroundColor: color.accent },
  dotMissing: { backgroundColor: color.background },
  year: { fontVariantNumeric: "tabular-nums", fontWeight: 600 },
  label: {
    color: color.textMuted,
    fontSize: size.xs,
    whiteSpace: {
      default: "nowrap",
      [media.shell]: { [IN_RAIL]: "normal", default: "nowrap" },
    },
  },
  here: { color: color.accent },
});

const addressOf = (version: StripVersion, base: string, merged: boolean) =>
  isPresent(version.href) ? lawAddress(version.href, base, merged) : undefined;

const yearOf = (version: StripVersion) =>
  isPresent(version.date) ? version.date.slice(0, 4) : "?";

const Point = (props: {
  version: StripVersion;
  last: boolean;
  href?: string;
}) => {
  const inner = () => (
    <>
      <span
        class={css(
          styles.dot,
          props.version.missing && styles.dotMissing,
          props.version.here && styles.dotHere
        )}
      />
      <span class={css(styles.year, props.version.here && styles.here)}>
        {yearOf(props.version)}
      </span>
      <span class={css(styles.label)}>{props.version.label}</span>
    </>
  );

  return (
    <li class={css(styles.point, props.last && styles.last)}>
      <Show
        when={!props.version.here && props.href}
        fallback={
          <span
            class={css(styles.entry)}
            aria-current={props.version.here ? "page" : undefined}
          >
            {inner()}
          </span>
        }
        keyed
      >
        {(href) => (
          <a class={css(linkStyles.base, styles.entry)} href={href}>
            {inner()}
          </a>
        )}
      </Show>
    </li>
  );
};

/**
 * Every version of a law on one time axis, oldest first: a filled dot has text, a hollow one is
 * known but not here, the one in the accent ink is on screen. Links lead to the law's one address
 * (`lawAddress`); `compareHref` adds the one button that compares them.
 */
export const VersionStrip = (props: {
  versions: StripVersion[];
  base: string;
  merged: boolean;
  compareHref?: string;
}) => (
  <nav class={css(styles.strip)} aria-label="Versi">
    <ScrollArea type="auto" class={css(styles.area, scrollsSideways)}>
      <ScrollAreaViewport class={css(styles.viewport)}>
        <ScrollAreaContent>
          <ol class={css(styles.axis)}>
            <For each={props.versions} keyed={false}>
              {(version, index) => (
                <Point
                  version={version()}
                  last={index === props.versions.length - 1}
                  href={addressOf(version(), props.base, props.merged)}
                />
              )}
            </For>
          </ol>
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <div class={css(styles.rail)}>
        <ScrollAreaScrollbar orientation="horizontal" class={css(styles.bar)}>
          <ScrollAreaThumb class={css(styles.thumb)} />
        </ScrollAreaScrollbar>
      </div>
    </ScrollArea>
    <Show when={props.compareHref}>
      {(href) => (
        <a class={css(button.base, styles.compare)} href={href()}>
          Bandingkan
        </a>
      )}
    </Show>
  </nav>
);
