import * as stylex from "@stylexjs/stylex";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { For, Show } from "solid-js";

import type { CompareLink, StripVersion } from "../lib/document-view.ts";
import { tanggalSingkat, textLabel } from "../lib/labels.ts";
import { lawAddress } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import type { Pair } from "../lib/version-pair.ts";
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
      [media.shell]: { [IN_RAIL]: `${DOT} 1fr`, default: "none" },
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
  dotHere: {
    borderColor: color.accent,
    backgroundColor: color.accent,
    boxShadow: `inset 0 0 0 ${space.hairline} ${color.background}`,
  },
  dotMissing: { backgroundColor: color.background },
  label: {
    color: color.text,
    fontSize: size.sm,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: {
      default: "nowrap",
      [media.shell]: { [IN_RAIL]: "normal", default: "nowrap" },
    },
  },
  text: { display: "flex", flexDirection: "column", minInlineSize: 0 },
  detail: {
    color: color.textMuted,
    fontSize: size.xs,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: {
      default: "nowrap",
      [media.shell]: { [IN_RAIL]: "normal", default: "nowrap" },
    },
  },
  here: { color: color.accent },
  covered: { position: "relative" },
  cover: { inset: 0, position: "absolute" },
  by: { position: "relative", zIndex: 1 },
  note: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockStart: space.s2,
  },
});

const LEGEND =
  "Titik: teks versi itu. Panah ↗: undang-undang yang mengubahnya.";

const MERGED_NOTE =
  "Teks tiap versi disusun otomatis dari undang-undang yang mengubahnya.";

const addressOf = (version: StripVersion, base: string, merged: boolean) =>
  isPresent(version.href) ? lawAddress(version.href, base, merged) : undefined;

const Point = (props: {
  version: StripVersion;
  last: boolean;
  href?: string;
  chosen: boolean;
}) => {
  const marked = () => props.version.here || props.chosen;
  const current = () => (marked() ? "true" : undefined);

  const laws = (by: StripVersion["by"], dated: boolean) => (
    <For each={by} keyed={false}>
      {(law, index) => (
        <>
          {dated || index > 0 ? " · " : ""}
          <a
            class={css(linkStyles.base, styles.by)}
            href={law().href}
            title={`Buka ${law().label} (undang-undang pengubah)`}
          >
            <span aria-hidden="true">↗ </span>
            {law().label}
          </a>
        </>
      )}
    </For>
  );

  const inner = (by?: StripVersion["by"]) => (
    <>
      <span
        class={css(
          styles.dot,
          props.version.missing && styles.dotMissing,
          marked() && styles.dotHere
        )}
      />
      <span class={css(styles.text)}>
        <span class={css(styles.label, marked() && styles.here)}>
          {props.version.missing
            ? props.version.label
            : textLabel(props.version.label)}
        </span>
        <span class={css(styles.detail)}>
          <Show when={props.version.date}>
            {(date) => tanggalSingkat(date())}
          </Show>
          {laws(by, isPresent(props.version.date))}
        </span>
      </span>
    </>
  );

  const target = () =>
    !props.version.here && isPresent(props.href) ? props.href : undefined;

  // WARNING: a link may not hold a link, so a point that names a law is a div: its own link covers the row and the law's link lies above it.
  return (
    <li class={css(styles.point, props.last && styles.last)}>
      <Show
        when={props.version.by}
        fallback={
          <Show
            when={target()}
            fallback={
              <span class={css(styles.entry)} aria-current={current()}>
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
        }
        keyed
      >
        {(by) => (
          <div
            class={css(styles.entry, styles.covered)}
            aria-current={current()}
          >
            <Show when={target()} keyed>
              {(href) => (
                <a
                  class={css(linkStyles.base, styles.cover)}
                  href={href}
                  aria-label={textLabel(props.version.label)}
                  title={`Buka ${textLabel(props.version.label)}`}
                />
              )}
            </Show>
            {inner(by)}
          </div>
        )}
      </Show>
    </li>
  );
};

const isChosen = (version: StripVersion, chosen: Pair | undefined) =>
  version.id !== undefined && chosen?.includes(version.id) === true;

/**
 * Every version of a law on one time axis, oldest first: a filled dot has text, a hollow one is
 * known but not here, the one in the accent ink is on screen. On a reading page the points link
 * to the law's one address (`lawAddress`) and `compare` adds the one button that compares the version
 * being read with the original. In a comparison (`chosen`) the strip is read-only: it marks the two
 * versions shown and links nowhere (decision 0057).
 */
export const VersionStrip = (props: {
  versions: StripVersion[];
  base: string;
  merged: boolean;
  compare?: CompareLink;
  chosen?: Pair;
}) => (
  <>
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
                    href={
                      props.chosen === undefined
                        ? addressOf(version(), props.base, props.merged)
                        : undefined
                    }
                    chosen={isChosen(version(), props.chosen)}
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
      <Show when={props.chosen === undefined && props.compare}>
        {(link) => (
          <a class={css(button.base, styles.compare)} href={link().href}>
            {link().label}
          </a>
        )}
      </Show>
    </nav>
    <Show when={props.versions.some((version) => version.by !== undefined)}>
      <p class={css(styles.note)}>{LEGEND}</p>
    </Show>
    <Show when={props.merged}>
      <p class={css(styles.note)}>{MERGED_NOTE}</p>
    </Show>
  </>
);
