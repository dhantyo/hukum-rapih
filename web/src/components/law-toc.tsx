import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Toggle, ToggleIcon } from "@ui-sdk/solid/toggle";
import { createEffect, createSignal, For, Show, useContext } from "solid-js";
import ArrowsInLineVertical from "~icons/ph/arrows-in-line-vertical";
import ArrowsOutLineVertical from "~icons/ph/arrows-out-line-vertical";

import { countsOf, rangeOf } from "../lib/nav-outline.ts";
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
import { setAllFolds } from "./law-fold.tsx";
import { PasalJump } from "./pasal-jump.tsx";

const CLOSED = ":not([open])";

const current = ":is([aria-current])";

const IN_DRAWER = stylex.when.ancestor(
  ':is([data-slot="drawer-content"])',
  drawerSheet
);

const styles = stylex.create({
  head: {
    gap: space.s2,
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    marginBlockEnd: space.s3,
    paddingInlineEnd: { [IN_DRAWER]: size.tap, default: null },
  },
  foldToggle: {
    padding: 0,
    borderColor: {
      default: "transparent",
      ":is([data-pressed])": color.line,
      ":hover": color.line,
    },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    placeItems: "center",
    backgroundColor: {
      default: "transparent",
      ":is([data-pressed])": color.backgroundSubtle,
      ":hover": color.backgroundSubtle,
    },
    blockSize: size.tap,
    color: {
      default: color.textMuted,
      ":is([data-pressed])": color.text,
      ":hover": color.text,
    },
    cursor: "pointer",
    display: "grid",
    inlineSize: size.tap,
    marginBlockEnd: { [IN_DRAWER]: 0, default: `calc(-1 * ${space.s2})` },
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
  },
  foldIcon: {
    placeItems: "center",
    display: "grid",
  },
  ticks: {
    margin: 0,
    padding: 0,
    gap: space.hairline,
    listStyle: "none",
    marginBlock: `${space.s1} ${space.s3}`,
    display: "flex",
  },
  tick: {
    flexBasis: 0,
    flexShrink: 1,
    minInlineSize: space.hairline,
  },
  tickMark: {
    backgroundColor: {
      [current]: color.text,
      default: color.lineStrong,
      ":hover": color.textMuted,
    },
    blockSize: space.s3,
    display: "block",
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

const targetOf = (href: string) => (href.startsWith("#") ? "_self" : undefined);

const chapterHref = (chapter: NavChapter) => chapter.href ?? `#${chapter.id}`;

const PasalGrid = (props: {
  cells: NavCell[];
  label: string;
  current?: string;
}) => (
  <ol class={css(styles.grid)} aria-label={props.label}>
    <For each={props.cells}>
      {(cell) => (
        <li>
          <a
            class={css(linkStyles.base, styles.cell)}
            href={cell.href}
            target={targetOf(cell.href)}
            aria-current={cell.href === props.current ? "page" : undefined}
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

const Chapter = (props: {
  chapter: NavChapter;
  here: Here;
  changes: boolean;
  current?: string;
}) => {
  const counted = () => countsOf(props.chapter.cells).length > 0;
  const reading = () => props.here[props.chapter.id] === true;

  return (
    <li data-ch={props.chapter.id} class={css(styles.chapter)}>
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <a
        href={chapterHref(props.chapter)}
        target={targetOf(chapterHref(props.chapter))}
        class={css(linkStyles.base, styles.chapterLink)}
        data-nav={props.chapter.id}
        aria-current={reading() ? "true" : undefined}
        title={nameOf(props.chapter)}
      >
        <span class={css(styles.meta)}>
          <span>{props.chapter.label}</span>
          <Show
            when={counted()}
            fallback={<span>{rangeOf(props.chapter.cells)}</span>}
          >
            <Counts cells={props.chapter.cells} />
          </Show>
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
            current={props.current}
            label={`Pasal dalam ${shortNameOf(props.chapter)}`}
          />
        </details>
      </Show>
    </li>
  );
};

const Minimap = (props: { chapters: NavChapter[]; here: Here }) => (
  <ol class={css(styles.ticks)} aria-hidden="true">
    <For each={props.chapters}>
      {(chapter) => (
        <li
          class={css(styles.tick)}
          style={{ "flex-grow": Math.max(1, chapter.cells.length) }}
        >
          {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
          <a
            class={css(styles.tickMark)}
            href={chapterHref(chapter)}
            target={targetOf(chapterHref(chapter))}
            tabindex="-1"
            aria-current={props.here[chapter.id] === true ? "true" : undefined}
            title={nameOf(chapter)}
          />
        </li>
      )}
    </For>
  </ol>
);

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
 * The contents beside the text. Reading a law or a draft it lists every BAB, one to a short row
 * with its pasal range, over a strip of ticks that shows the law's shape; the BAB being read
 * opens to the grid of its pasal. Comparing (`changes`) it lists only the BAB and pasal that
 * changed, with a count of each kind of change. Either way it follows the reader (`place`, the BAB
 * being read) and every link leads to an element the page has.
 */
export const Toc = (props: {
  outline: NavOutline;
  /** The list holds what a comparison changed, not the whole text. */
  changes?: boolean;
  /** The text has a Penjelasan to link to. */
  explanation?: boolean;
  /** A law's path and the names of its Lampiran, each on a page of its own */
  lampiran?: { law: string; names: readonly string[] };
  /** The address of the pasal the page shows, where each is a page of its own (decision 0093). */
  current?: string;
  /** The way from the whole text to its pasal one at a time. */
  reader?: JSX.Element;
}) => {
  const { place, here } = useContext(ReadingPlaceContext);

  const [collapsed, setCollapsed] = createSignal(
    () => props.outline.chapters.length < 0
  );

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
      aria-label={props.changes === true ? "Yang berubah" : "Daftar isi"}
      ref={(element) => {
        root = element;
      }}
    >
      <div class={css(styles.head)}>
        <h2 class={css(panel.title)}>
          {props.changes === true ? "Yang berubah" : "Daftar isi"}
        </h2>
        <Show when={props.changes !== true && props.current === undefined}>
          <Toggle
            class={css(styles.foldToggle)}
            pressed={collapsed()}
            aria-label="Tutup semua"
            title={collapsed() ? "Buka semua" : "Tutup semua"}
            onPressedChange={(next) => {
              setCollapsed(next);
              setAllFolds(!next);
            }}
          >
            <ToggleIcon class={css(styles.foldIcon)}>
              <Show
                when={collapsed()}
                fallback={
                  <ArrowsInLineVertical
                    width="16"
                    height="16"
                    aria-hidden="true"
                  />
                }
              >
                <ArrowsOutLineVertical
                  width="16"
                  height="16"
                  aria-hidden="true"
                />
              </Show>
            </ToggleIcon>
          </Toggle>
        </Show>
      </div>
      {props.reader}
      <Show when={targets().length > 0}>
        <PasalJump
          targets={targets().map(({ num, href }) => ({ num, href }))}
        />
      </Show>
      <Show when={props.changes !== true && props.outline.chapters.length > 1}>
        <Minimap chapters={props.outline.chapters} here={here} />
      </Show>
      <Show when={props.changes === true && props.outline.chapters.length > 0}>
        <p class={css(styles.hint)}>Jumlah pasal yang berubah di tiap bab</p>
      </Show>
      <ol class={css(styles.list)}>
        <For each={props.outline.chapters}>
          {(chapter) => (
            <Chapter
              chapter={chapter}
              here={here}
              current={props.current}
              changes={props.changes === true}
            />
          )}
        </For>
        <Show when={props.outline.loose.length > 0}>
          <li>
            <PasalGrid
              cells={props.outline.loose}
              current={props.current}
              label="Pasal"
            />
          </li>
        </Show>
        <Show when={props.explanation}>
          <li>
            <a
              href="#penjelasan"
              target="_self"
              class={css(linkStyles.base, styles.chapterLink)}
            >
              <span class={css(styles.label)}>Penjelasan</span>
            </a>
          </li>
        </Show>
        <Show when={props.lampiran}>
          {(lampiran) => (
            <LampiranLinks law={lampiran().law} names={lampiran().names} />
          )}
        </Show>
      </ol>
    </nav>
  );
};
