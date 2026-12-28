import * as stylex from "@stylexjs/stylex";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { For, onSettled, Show } from "solid-js";

import type { CompareLink, StripVersion } from "../lib/document-view.ts";
import { tanggalSingkat, textLabel } from "../lib/labels.ts";
import { lawAddress } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import type { Pair } from "../lib/version-pair.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { scrollsSideways } from "../styles/markers.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const DOT = "0.75rem";
const BAR = "0.4rem";
const VISIBLE = ":is([data-visible])";
const DRAGGING = ":is([data-dragging])";
const OVERFLOWS = ":is([data-overflow-x])";

const styles = stylex.create({
  strip: {
    gap: space.s4,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    marginBlockStart: space.s5,
  },
  area: { maxInlineSize: "100%", minInlineSize: 0, position: "relative" },
  viewport: { scrollbarWidth: "none" },
  axis: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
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
    backgroundColor: { [DRAGGING]: color.text, default: color.lineStrong },
    blockSize: "100%",
  },
  point: {
    flexShrink: 0,
    paddingInlineEnd: space.s6,
    position: "relative",
    "::before": {
      backgroundColor: color.lineStrong,
      blockSize: 1,
      content: '""',
      inlineSize: "auto",
      insetBlockStart: `calc(${DOT} / 2)`,
      insetInlineEnd: 0,
      insetInlineStart: 0,
      position: "absolute",
    },
  },
  last: {
    paddingInlineEnd: 0,
    "::before": { insetInlineEnd: "auto" },
  },
  entry: {
    textDecoration: "none",
    color: color.text,
    display: "grid",
    rowGap: space.s1,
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
    borderColor: color.text,
    backgroundColor: color.text,
    boxShadow: `inset 0 0 0 ${space.hairline} ${color.background}`,
  },
  dotMissing: { backgroundColor: color.background },
  label: {
    color: color.text,
    fontSize: size.sm,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  text: { display: "flex", flexDirection: "column", minInlineSize: 0 },
  detail: {
    color: color.textMuted,
    fontSize: size.xs,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  here: { fontWeight: 600 },
  covered: { position: "relative" },
  cover: { inset: 0, position: "absolute" },
  by: { position: "relative", zIndex: 1 },
});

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
            class={css(linkStyles.base, linkStyles.ink, styles.by)}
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
          {isPresent(props.version.date)
            ? tanggalSingkat(props.version.date)
            : undefined}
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
 * known but not here, the one with a ring and a semibold label is on screen. On a reading page the points link
 * to the law's one address (`lawAddress`) and `compare` adds the one button that compares the version
 * being read with the original. In a comparison (`chosen`) the strip is read-only: it marks the two
 * versions shown and links nowhere (decision 0057). Where the axis is wider than its box, it starts at
 * the version on screen.
 */
export const VersionStrip = (props: {
  versions: StripVersion[];
  base: string;
  merged: boolean;
  compare?: CompareLink;
  chosen?: Pair;
}) => {
  let box: HTMLElement | undefined;

  onSettled(() => {
    const here = box?.querySelector<HTMLElement>("[aria-current]");

    if (here && box) {
      box.scrollLeft +=
        here.getBoundingClientRect().right - box.getBoundingClientRect().right;
    }
  });

  return (
    <nav class={css(styles.strip)} aria-label="Versi">
      <ScrollArea type="auto" class={css(styles.area, scrollsSideways)}>
        <ScrollAreaViewport
          ref={(element: HTMLElement) => {
            box = element;
          }}
          class={css(styles.viewport)}
        >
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
          <a class={css(button.base)} href={link().href}>
            {link().label}
          </a>
        )}
      </Show>
    </nav>
  );
};
