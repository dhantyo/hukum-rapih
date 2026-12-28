import * as stylex from "@stylexjs/stylex";
import { createEffect, For, Show, useContext } from "solid-js";

import { countsOf } from "../lib/nav-outline.ts";
import type { NavCell, NavChapter, NavOutline } from "../lib/nav-outline.ts";
import { lampiranUrl } from "../lib/paths.ts";
import { ReadingPlaceContext } from "../lib/reading-place.ts";
import type { Here } from "../lib/reading-place.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { drawerSheet, fold } from "../styles/markers.stylex.ts";
import { panel } from "../styles/panel.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { MarkIcon } from "./compare-block.tsx";
import { PasalJump } from "./pasal-jump.tsx";

const CLOSED = ":not([open])";

const current = ":is([aria-current])";

const PANEL_BELOW_WINDOW = "18rem";

const IN_DRAWER = stylex.when.ancestor(
  ':is([data-slot="drawer-content"])',
  drawerSheet
);

const styles = stylex.create({
  head: {
    marginBlockEnd: space.s3,
    paddingInlineEnd: { [IN_DRAWER]: size.tap, default: null },
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    marginBlockEnd: space.s6,
  },
  hint: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockEnd: space.s2,
  },
  chapterLink: {
    paddingBlock: {
      default: space.s1,
    },
    textDecoration: "none",
    borderInlineStartColor: {
      [current]: color.text,
      default: "transparent",
    },
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: space.hairline,
    color: color.text,
    display: "block",
    fontWeight: { [current]: 600, default: null },
    lineHeight: 1.35,
    paddingInlineEnd: space.s3,
    paddingInlineStart: `calc(${space.s3} - ${space.hairline})`,
    scrollMarginBlockEnd: PANEL_BELOW_WINDOW,
  },
  label: {
    color: color.textMuted,
    display: "block",
    fontSize: size.xs,
  },
  block: { display: "block" },
  meta: {
    gap: space.s2,
    color: color.textMuted,
    display: "flex",
    fontSize: size.xs,
    justifyContent: "space-between",
  },
  clamped: {
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    display: "-webkit-box",
  },
  counts: {
    gap: space.s2,
    display: "flex",
    fontWeight: 600,
  },
  count: {
    gap: space.hairline,
    alignItems: "center",
    display: "inline-flex",
  },
  grid: {
    margin: 0,
    padding: 0,
    gap: space.s1,
    listStyle: "none",
    marginBlock: `${space.s1} ${space.s2}`,
    display: "flex",
    flexWrap: "wrap",
    marginInlineStart: space.s3,
  },
  cell: {
    borderRadius: size.radius,
    paddingInline: space.s1,
    placeItems: "center",
    textDecoration: {
      default: "none",
      ":is([data-mk=del])": "line-through",
    },
    backgroundColor: {
      [current]: color.backgroundSubtle,
      default: null,
      ":is([data-mk=del])": color.delBackground,
      ":is([data-mk=ins])": color.insBackground,
      ":is([data-mk=mod])": color.modBackground,
    },
    color: {
      [current]: color.text,
      default: color.text,
      ":is([data-mk=del])": color.delText,
      ":is([data-mk=ins])": color.insText,
      ":is([data-mk=mod])": color.modText,
    },
    display: "grid",
    fontSize: size.xs,
    fontVariantNumeric: "tabular-nums",
    fontWeight: { [current]: 600, default: null, ":is([data-mk])": 600 },
    minBlockSize: {
      default: space.s6,
    },
    minInlineSize: {
      default: "2.25rem",
    },
  },
  chapter: { position: "relative" },
  toggle: {
    borderRadius: size.radius,
    listStyle: "none",
    blockSize: space.s4,
    color: color.textMuted,
    inlineSize: space.s3,
    insetBlockStart: space.s1,
    insetInlineStart: 0,
    opacity: { default: 0, ":focus-visible": 1 },
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
    pointerEvents: "none",
    position: "absolute",
    "::before": {
      blockSize: 6,
      borderBlockEndColor: "currentColor",
      borderBlockEndStyle: "solid",
      borderBlockEndWidth: 1.6,
      borderInlineEndColor: "currentColor",
      borderInlineEndStyle: "solid",
      borderInlineEndWidth: 1.6,
      content: '""',
      inlineSize: 6,
      insetBlockStart: 5,
      insetInlineStart: 3,
      position: "absolute",
      transform: {
        default: "rotate(45deg)",
        [stylex.when.ancestor(CLOSED, fold)]: "rotate(-45deg)",
      },
    },
  },
});

const PasalGrid = (props: { cells: NavCell[]; label: string }) => (
  <ol class={css(styles.grid)} aria-label={props.label}>
    <For each={props.cells}>
      {(cell) => (
        <li>
          <a
            class={css(linkStyles.base, styles.cell)}
            href={cell.href}
            target="_self"
            data-mk={cell.mark}
          >
            {cell.num}
          </a>
        </li>
      )}
    </For>
  </ol>
);

const Counts = (props: { cells: NavCell[] }) => (
  <span class={css(styles.counts)}>
    <For each={countsOf(props.cells)}>
      {(change) => (
        <span class={css(styles.count)}>
          <MarkIcon kind={change.mark} />
          {change.count}
        </span>
      )}
    </For>
  </span>
);

const nameOf = (chapter: NavChapter) =>
  [chapter.label, chapter.heading].filter(isPresent).join(" ");

const shortNameOf = (chapter: NavChapter) =>
  isPresent(chapter.label) ? chapter.label : nameOf(chapter);

const Chapter = (props: { chapter: NavChapter; here: Here }) => {
  const reading = () => props.here[props.chapter.id] === true;

  return (
    <li data-ch={props.chapter.id} class={css(styles.chapter)}>
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <a
        href={`#${props.chapter.id}`}
        target="_self"
        class={css(linkStyles.base, styles.chapterLink)}
        data-nav={props.chapter.id}
        aria-current={reading() ? "true" : undefined}
        title={nameOf(props.chapter)}
      >
        <span class={css(styles.meta)}>
          <span>{props.chapter.label}</span>
          <Counts cells={props.chapter.cells} />
        </span>
        <Show when={isPresent(props.chapter.heading)}>
          <span class={css(styles.block, !reading() && styles.clamped)}>
            {props.chapter.heading}
          </span>
        </Show>
      </a>
      <Show when={props.chapter.cells.length > 0}>
        <details open={reading()} class={css(fold)}>
          <summary
            class={css(styles.toggle)}
            aria-label={`Pasal dalam ${shortNameOf(props.chapter)}`}
          />
          <PasalGrid
            cells={props.chapter.cells}
            label={`Pasal dalam ${shortNameOf(props.chapter)}`}
          />
        </details>
      </Show>
    </li>
  );
};

/** A link to each of a law's Lampiran pages, as items of a contents list; `here` is the
 * number (from 1) of the Lampiran the page shows. */
export const LampiranLinks = (props: {
  law: string;
  names: readonly string[];
  here?: number;
}) => (
  <For each={props.names}>
    {(name, index) => (
      <li>
        <a
          href={lampiranUrl(props.law, index() + 1)}
          aria-current={props.here === index() + 1 ? "page" : undefined}
          class={css(linkStyles.base, styles.chapterLink)}
        >
          <span class={css(styles.label)}>{name}</span>
        </a>
      </li>
    )}
  </For>
);

/**
 * The list beside a comparison: the BAB and pasal that changed, with a count of each kind of change.
 * It follows the reader (`place`, the BAB being read), whose BAB opens to the grid of its pasal, and
 * every link leads to an element the page has.
 */
export const Toc = (props: { outline: NavOutline }) => {
  const { place, here } = useContext(ReadingPlaceContext);

  let root: HTMLElement | undefined;

  const targets = () => [
    ...props.outline.chapters.flatMap((chapter) => chapter.cells),
    ...props.outline.loose,
  ];

  createEffect(
    () => place(),
    (id) => {
      if (id !== undefined) {
        root
          ?.querySelector(`[data-nav="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: "nearest", container: "nearest" });
      }
    }
  );

  return (
    <nav
      aria-label="Yang berubah"
      ref={(element) => {
        root = element;
      }}
    >
      <h2 class={css(panel.title, styles.head)}>Yang berubah</h2>
      <Show when={targets().length > 0}>
        <PasalJump
          targets={targets().map(({ num, href }) => ({ num, href }))}
        />
      </Show>
      <Show when={props.outline.chapters.length > 0}>
        <p class={css(styles.hint)}>Jumlah pasal yang berubah di tiap bab</p>
      </Show>
      <ol class={css(styles.list)}>
        <For each={props.outline.chapters}>
          {(chapter) => <Chapter chapter={chapter} here={here} />}
        </For>
        <Show when={props.outline.loose.length > 0}>
          <li>
            <PasalGrid cells={props.outline.loose} label="Pasal" />
          </li>
        </Show>
      </ol>
    </nav>
  );
};
