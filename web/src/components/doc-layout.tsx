import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@ui-sdk/solid/drawer";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/solid/scroll-area";
import { createEffect, createSignal, Show } from "solid-js";
import List from "~icons/ph/list";

import type { Crumb } from "../lib/document-view.ts";
import { mirrorHeader } from "../lib/header-away.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { drawerSheet } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { Breadcrumbs } from "./breadcrumbs.tsx";

const MOTION = "@media (prefers-reduced-motion: no-preference)";

const BELOW_SHELL = "@media (min-width: 961px) and (max-width: 1343px)";

const DRAGGED = ":is([data-dragging])";

const BAR_SHOWN = ":is([data-visible])";
const PANEL_HEIGHT = `calc(100vh - ${space.s6} - ${size.header})`;

const styles = stylex.create({
  full: { gridColumnEnd: "-1", gridColumnStart: "1" },
  head: {
    gridColumnEnd: "-1",
    gridColumnStart: "1",
    marginBlockStart: space.s4,
  },
  headAlone: {
    marginBlockEnd: { default: space.s4, [media.shell]: space.s5 },
  },
  eyebrow: { margin: 0, color: color.textMuted, fontSize: size.sm },
  title: {
    fontSize: { default: size.xxl, [media.phone]: size.xl },
    marginBlockEnd: space.s2,
  },
  subtitle: {
    margin: 0,
    color: color.textMuted,
    fontSize: { default: size.lg, [media.phone]: size.base },
  },
  column: { marginInline: "auto", maxInlineSize: size.measure },
  comparing: {
    alignItems: "start",
    display: "grid",
    gridTemplateColumns: {
      [BELOW_SHELL]: "minmax(0, 1fr)",
      default: `${size.panel} ${size.gutter} minmax(0, 1fr)`,
      [media.tablet]: "minmax(0, 1fr)",
    },
  },
  about: {
    gridColumnEnd: "-1",
    gridColumnStart: "1",
    marginBlockEnd: { default: space.s4, [media.shell]: space.s5 },
  },
  tools: {
    gap: { default: space.s4, [media.phone]: `${space.s1} ${space.s3}` },
    paddingBlock: space.s2,
    transition: {
      default: `top ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
    alignItems: "center",
    backgroundColor: color.background,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    marginBlockEnd: space.s5,
    position: { default: "static", [media.tall]: "sticky" },
    zIndex: 5,
    top: { default: size.header, ":is([data-header-away])": 0 },
  },
  panel: {
    display: {
      [BELOW_SHELL]: "none",
      default: null,
      [media.tablet]: "none",
    },
    fontSize: size.sm,
    position: "sticky",
    top: `calc(${space.s4} + ${size.header})`,
  },
  viewport: {
    blockSize: "100%",
    paddingBlockEnd: space.s6,
  },
  viewportFixed: { maxBlockSize: PANEL_HEIGHT },
  bar: {
    borderRadius: size.radius,
    transition: { [MOTION]: "opacity 0.15s ease", default: null },
    inlineSize: space.s1,
    opacity: { [BAR_SHOWN]: 1, default: 0 },
    translate: `${space.s2} 0`,
  },
  thumb: {
    borderRadius: size.radius,
    backgroundColor: { [DRAGGED]: color.text, default: color.lineStrong },
    inlineSize: "100%",
  },
  compared: {
    gridColumn: {
      [BELOW_SHELL]: 1,
      default: 3,
      [media.tablet]: 1,
    },
    minInlineSize: 0,
  },
  // WARNING: anchored at the bottom; from the top, a phone's address bar sliding away moves it.
  opener: {
    gap: space.s2,
    visibility: { default: null, ":is([data-open])": "hidden" },
  },
  openerComparing: {
    display: {
      [BELOW_SHELL]: "inline-flex",
      default: "none",
      [media.tablet]: "inline-flex",
    },
    insetBlockEnd: space.s5,
    insetInlineStart: space.s4,
    position: "fixed",
    zIndex: 10,
  },
  place: { color: color.textMuted, fontWeight: 400 },
  backdrop: { inset: 0, backgroundColor: color.scrim, position: "fixed" },
  sheet: {
    paddingBlock: space.s4,
    paddingInline: space.s5,
    backgroundColor: color.background,
    blockSize: "100dvh",
    borderInlineEndColor: color.lineStrong,
    borderInlineEndStyle: "solid",
    borderInlineEndWidth: 1,
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    flexDirection: "column",
    fontFamily: "inherit",
    fontSize: size.sm,
    inlineSize: `min(${size.drawer}, calc(100vw - ${space.s7}))`,
  },
  sheetScroll: { flexGrow: 1, minBlockSize: 0, position: "relative" },
  sheetClose: {
    backgroundColor: color.background,
    insetBlockStart: space.s4,
    insetInlineEnd: space.s5,
    position: "absolute",
    zIndex: 1,
  },
  closeButton: {
    padding: 0,
    borderRadius: size.radius,
    borderWidth: 0,
    placeItems: "center",
    backgroundColor: "transparent",
    blockSize: size.tap,
    color: {
      default: color.textMuted,
      ":hover": color.text,
    },
    cursor: "pointer",
    display: "grid",
    fontSize: size.lg,
    inlineSize: size.tap,
    marginInlineEnd: `calc(-1 * ${space.s3})`,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
  },
});

const PanelScroll = (props: {
  label: string;
  class?: string;
  fixed?: boolean;
  children: JSX.Element;
}) => (
  <ScrollArea class={props.class}>
    <ScrollAreaViewport
      render={(viewport) => <aside {...viewport} />}
      aria-label={props.label}
      class={css(styles.viewport, props.fixed === true && styles.viewportFixed)}
    >
      <ScrollAreaContent>{props.children}</ScrollAreaContent>
    </ScrollAreaViewport>
    <ScrollAreaScrollbar class={css(styles.bar)}>
      <ScrollAreaThumb class={css(styles.thumb)} />
    </ScrollAreaScrollbar>
  </ScrollArea>
);

const PanelDrawer = (props: {
  label: string;
  place?: string;
  comparing: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: JSX.Element;
}) => (
  <Drawer
    side="left"
    open={props.open}
    onOpenChange={(next) => {
      props.onOpenChange(next);
    }}
  >
    <DrawerTrigger
      class={css(
        button.base,
        styles.opener,
        props.comparing && styles.openerComparing
      )}
    >
      <List width="18" height="18" aria-hidden="true" />
      {props.label}
      <Show when={props.place}>
        {(place) => <span class={css(styles.place)}>{place()}</span>}
      </Show>
    </DrawerTrigger>
    <DrawerBackdrop class={css(styles.backdrop)} />
    <DrawerContent
      class={css(styles.sheet, drawerSheet)}
      onClick={(event: MouseEvent) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a[href]") !== null
        ) {
          props.onOpenChange(false);
        }
      }}
    >
      <DrawerTitle class={css(accessibility.visuallyHidden)}>
        {props.label}
      </DrawerTitle>
      <DrawerClose
        class={css(styles.closeButton, styles.sheetClose)}
        aria-label="Tutup"
      >
        <span aria-hidden="true">×</span>
      </DrawerClose>
      <PanelScroll label={props.label} class={css(styles.sheetScroll)}>
        {props.children}
      </PanelScroll>
    </DrawerContent>
  </Drawer>
);

/**
 * A document page in one column, read from top to bottom: breadcrumbs, the title block with what is
 * known of the document, `about`, the bar of ways to read (`tools`, and the button of the contents'
 * drawer), then the text (DESIGN.md "Spacing and layout"). A comparison (`comparing`) is wide instead,
 * with `panel` in a column beside it; below `media.shell` that column is hidden and the drawer takes
 * its place. No script chooses between them.
 */
export const DocLayout = (props: {
  crumbs: Crumb[];
  /** The line above the title; not shown when it says the same (the UUD's printed title is both). */
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Where the document stands and what is known of it, last in the title block. */
  status?: JSX.Element;
  /** The versions and a bill's journey, between the title block and the text. */
  about?: JSX.Element;
  /** The page has something to show in `about`. Set with it. */
  hasAbout?: boolean;
  /** The ways to read the text, in the bar that stays under the header. */
  tools?: JSX.Element;
  /** The page has something to show in `tools`. Set with it. */
  hasTools?: boolean;
  panelLabel?: string;
  /** The BAB being read, on the button that opens the drawer. */
  panelPlace?: string;
  /** What the panel holds; absent when the page has nothing to move through, which then has no panel and no drawer. */
  panel?: JSX.Element;
  /** The panel is present. Set with `panel`. */
  hasPanel?: boolean;
  /** The page is a comparison's. */
  comparing?: boolean;
  children: JSX.Element;
}) => {
  const wide = () => props.comparing === true;
  const hasPanel = () => props.hasPanel === true;
  const [drawerOpen, setDrawerOpen] = createSignal(false);
  const [bar, setBar] = createSignal<HTMLElement | undefined>();
  const location = useLocation();

  createEffect(bar, (element) => {
    const header = document.querySelector("header");

    return element === undefined || header === null
      ? undefined
      : mirrorHeader(header, element);
  });

  createEffect(
    () => `${location.pathname}${location.search}${location.hash}`,
    () => {
      setDrawerOpen(false);
    }
  );

  return (
    <main class={css(wide() ? styles.comparing : styles.column)}>
      <div class={css(styles.full)}>
        <Breadcrumbs crumbs={props.crumbs} />
      </div>
      <header
        class={css(styles.head, props.hasAbout !== true && styles.headAlone)}
      >
        <Show when={props.eyebrow !== props.title}>
          <p class={css(styles.eyebrow)}>{props.eyebrow}</p>
        </Show>
        <h1 class={css(styles.title)}>{props.title}</h1>
        <Show when={!wide() && props.subtitle}>
          {(subtitle) => <p class={css(styles.subtitle)}>{subtitle()}</p>}
        </Show>
        {props.status}
      </header>
      <Show when={props.hasAbout}>
        <div class={css(styles.about)}>{props.about}</div>
      </Show>
      <Show when={hasPanel() || props.hasTools}>
        <div
          class={css(wide() ? styles.full : styles.tools)}
          ref={(element: HTMLElement) => {
            setBar(element);
          }}
        >
          {props.tools}
          <Show when={hasPanel()}>
            <PanelDrawer
              label={props.panelLabel ?? ""}
              place={props.panelPlace}
              comparing={wide()}
              open={drawerOpen()}
              onOpenChange={(next) => {
                setDrawerOpen(next);
              }}
            >
              {props.panel}
            </PanelDrawer>
          </Show>
        </div>
      </Show>
      <Show when={wide()} fallback={props.children}>
        <div class={css(styles.panel)}>
          <Show when={hasPanel()}>
            <PanelScroll label={props.panelLabel ?? ""} fixed>
              {props.panel}
            </PanelScroll>
          </Show>
        </div>
        <div class={css(styles.compared)}>{props.children}</div>
      </Show>
    </main>
  );
};
