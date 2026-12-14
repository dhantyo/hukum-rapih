import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createEffect, Show } from "solid-js";

import { createColumnSwap } from "../lib/column-swap.ts";
import type { VersionChoice } from "../lib/compared-pasal.ts";
import { slide } from "../styles/column-shift.stylex.ts";
import { css } from "../styles/css.ts";
import { headerOffset } from "../styles/header-offset.stylex.ts";
import { linkStyles } from "../styles/link.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";
import { underHeader } from "../styles/under-header.ts";
import { VersionPicker } from "./collection-version-picker.tsx";
import { Legend } from "./compare-block.tsx";
import { LabelledCheckbox } from "./labelled-checkbox.tsx";

const GRABBED = ":is([data-grabbed])";
const SLIDING = ":is([data-cmp-sliding])";
const SEPARATOR = ",";
const RAIL_THICKNESS = "2px";

const styles = stylex.create({
  root: {
    paddingBlock: `${space.s3} ${space.s2}`,
    backgroundColor: color.background,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockEnd: space.s5,
  },
  sticky: {
    position: { default: "sticky", [media.tablet]: "static" },
    zIndex: 4,
    top: headerOffset["--header-shown"],
  },
  top: {
    gap: `${space.s1} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  title: { margin: 0, fontSize: size.base, fontWeight: 600 },
  summary: { color: color.textMuted },
  actions: {
    gap: `${space.s1} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    marginInlineStart: { default: "auto", [media.tablet]: 0 },
  },
  close: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s3,
    textDecoration: "none",
    alignItems: "center",
    display: "inline-flex",
    minBlockSize: space.s6,
  },
  chooser: {
    marginBlockStart: space.s3,
    position: "relative",
  },
  slots: {
    margin: 0,
    padding: 0,
    borderWidth: 0,
    alignItems: "center",
    display: "grid",
    gridAutoColumns: "minmax(0, 1fr)",
    gridAutoFlow: "column",
    minInlineSize: 0,
  },
  slot: {
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s1,
    marginInline: { default: space.s5, [media.tablet]: space.s1 },
    paddingBlock: space.hairline,
    paddingInline: `${space.s1} ${space.s2}`,
    transition: {
      default: motion.liftTransition,
      [stylex.when.ancestor(SLIDING)]:
        `${motion.liftTransition}, translate ${slide.glide} ${motion.glideEasing}`,
      [motion.reduced]: "none",
    },
    alignItems: "center",
    backgroundColor: color.background,
    display: "flex",
    justifySelf: "center",
    maxInlineSize: "100%",
    minInlineSize: 0,
    outlineColor: color.lineStrong,
    outlineStyle: { [GRABBED]: "solid", default: "none" },
    outlineWidth: 1,
    position: "relative",
    scale: { [GRABBED]: 1.04, default: 1 },
    userSelect: "none",
    zIndex: { [GRABBED]: 3, default: 1 },
  },
  slot0: {
    translate: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: `${slide.pill} 0`,
    },
  },
  slot1: {
    translate: {
      default: null,
      [stylex.when.ancestor(SLIDING)]: `calc(${slide.pill} * -1) 0`,
    },
  },
  handle: {
    padding: 0,
    borderRadius: size.radius,
    borderWidth: 0,
    placeItems: "center",
    backgroundColor: "transparent",
    blockSize: space.s6,
    color: color.textMuted,
    cursor: { default: "grab", ":active": "grabbing" },
    display: {
      default: "grid",
      [media.tablet]: "none",
    },
    flexShrink: 0,
    inlineSize: space.s4,
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
    touchAction: "none",
  },
  rail: {
    inset: 0,
    alignItems: "center",
    display: "grid",
    pointerEvents: "none",
    position: "absolute",
    zIndex: 0,
  },
  line: {
    marginInline: "25%",
    backgroundColor: color.lineStrong,
    blockSize: RAIL_THICKNESS,
    position: "relative",
  },
  swap: {
    borderColor: {
      default: color.lineStrong,
      ":focus-visible": color.accent,
      ":hover": color.accent,
    },
    borderRadius: "50%",
    borderStyle: "solid",
    borderWidth: 1,
    placeItems: "center",
    textDecoration: "none",
    backgroundColor: color.background,
    blockSize: space.s6,
    color: { default: color.textMuted, ":hover": color.accent },
    display: { default: "grid", [media.tablet]: "none" },
    inlineSize: space.s6,
    insetBlockStart: "50%",
    insetInlineStart: "50%",
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
    pointerEvents: "auto",
    position: "absolute",
    transform: "translate(-50%, -50%)",
    zIndex: 2,
  },
});

/** The address for a choice of the two versions, as a person would type it: `?v=a,b`, then
 * `&pasal=5` when a filter is set. */
export const columnsHref = (ids: string[], pasal = "") => {
  const query = new URLSearchParams({ v: ids.join(SEPARATOR) });

  if (pasal !== "") {
    query.set("pasal", pasal);
  }

  return `?${query.toString().replaceAll("%2C", SEPARATOR)}`;
};

const SwapIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path
      d="M3 6h10m0 0-2.5-2.5M13 6l-2.5 2.5M13 10H3m0 0 2.5-2.5M3 10l2.5 2.5"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
);

const Grip = () => (
  <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true">
    <g fill="currentColor">
      <circle cx="3" cy="4" r="1.2" />
      <circle cx="7" cy="4" r="1.2" />
      <circle cx="3" cy="8" r="1.2" />
      <circle cx="7" cy="8" r="1.2" />
      <circle cx="3" cy="12" r="1.2" />
      <circle cx="7" cy="12" r="1.2" />
    </g>
  </svg>
);

const Pill = (props: {
  place: 0 | 1;
  versions: VersionChoice[];
  id: string;
  swap: ReturnType<typeof createColumnSwap>;
  onPick: (id: string) => void;
}) => (
  <div
    class={css(styles.slot, props.place === 0 ? styles.slot0 : styles.slot1)}
    data-pill
  >
    <button
      type="button"
      class={css(styles.handle)}
      title="Geser untuk mengubah urutan kolom"
      tabindex="-1"
      aria-hidden="true"
      onPointerDown={(event) => {
        props.swap.grab(event, props.place);
      }}
      onPointerMove={(event) => {
        props.swap.move(event);
      }}
      onPointerUp={() => {
        props.swap.drop();
      }}
      onPointerCancel={() => {
        props.swap.drop();
      }}
    >
      <Grip />
    </button>
    <VersionPicker
      label={`Versi kolom ${props.place + 1}`}
      versions={props.versions}
      value={props.id}
      onPick={props.onPick}
    />
  </div>
);

const Columns = (props: {
  versions: VersionChoice[];
  ids: string[];
  href: (ids: string[]) => string;
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const first = () => props.ids[0];
  const second = () => props.ids[1];

  const citeOf = (id: string) =>
    props.versions.find((entry) => entry.id === id)?.cite ?? id;

  const open = (ids: string[]) => {
    navigate(`${location.pathname}${props.href(ids)}`, { scroll: false });
  };

  let chooser: HTMLElement | undefined;

  const columns = createColumnSwap(
    () => chooser,
    () => {
      open([second(), first()]);
    }
  );

  createEffect(
    () => props.ids.join(SEPARATOR),
    () => {
      columns.reset();
    }
  );

  return (
    <div
      class={css(styles.chooser)}
      ref={(element) => {
        chooser = element;
      }}
    >
      <fieldset class={css(styles.slots)} aria-label="Versi yang dibandingkan">
        <Pill
          place={0}
          versions={props.versions}
          id={first()}
          swap={columns}
          onPick={(id) => {
            open([id, second()]);
          }}
        />
        <Pill
          place={1}
          versions={props.versions}
          id={second()}
          swap={columns}
          onPick={(id) => {
            open([first(), id]);
          }}
        />
      </fieldset>
      <div class={css(styles.rail)}>
        <div class={css(styles.line)}>
          <a
            class={css(linkStyles.base, styles.swap)}
            href={props.href([second(), first()])}
            aria-label={`Tukar kolom ${citeOf(first())} dan ${citeOf(second())}`}
            title="Tukar kolom"
            noscroll
            target="_self"
            onClick={(event) => {
              event.preventDefault();
              columns.swap();
            }}
          >
            <SwapIcon />
          </a>
        </div>
      </div>
    </div>
  );
};

/**
 * The bar of every comparison: its title and summary, the chooser of the two versions, what the
 * marks mean. `children` are more controls (a filter, quick choices); `href` is the address of a
 * choice of the two versions.
 */
export const CompareBar = (props: {
  versions: VersionChoice[];
  ids: string[];
  href: (ids: string[]) => string;
  summary: string;
  /** Pinned under the site header while the text scrolls (the reading view). */
  sticky?: boolean;
  /** Whether unchanged pasal are currently hidden. */
  onlyChanged?: boolean;
  /** When set, offers to hide the pasal that did not change (a comparison inside the text). */
  onOnlyChanged?: (onlyChanged: boolean) => void;
  /** Offers a way back to the page without the comparison. */
  closable?: boolean;
  children?: JSX.Element;
}) => (
  <section
    class={css(
      styles.root,
      props.sticky === true && [styles.sticky, underHeader.offset]
    )}
    aria-labelledby="cmp-title"
    data-cmp-bar
  >
    <div class={css(styles.top)}>
      <h2 id="cmp-title" class={css(styles.title)}>
        Bandingkan versi
      </h2>
      <output class={css(styles.summary)}>{props.summary}</output>
      <div class={css(styles.actions)}>
        <Show when={props.onOnlyChanged !== undefined}>
          <LabelledCheckbox
            flush
            label="Yang berubah saja"
            checked={props.onlyChanged === true}
            onChange={(next) => {
              props.onOnlyChanged?.(next);
            }}
          />
        </Show>
        <Show when={props.closable}>
          <a
            class={css(linkStyles.base, styles.close)}
            href="./"
            target="_self"
          >
            Tutup
          </a>
        </Show>
      </div>
    </div>
    <Columns versions={props.versions} ids={props.ids} href={props.href} />
    <Legend />
    {props.children}
  </section>
);
