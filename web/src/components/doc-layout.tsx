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
import { createSignal, For, Show } from "solid-js";
import CaretRight from "~icons/ph/caret-right";

import type { Crumb, TopicLink } from "../lib/document-view.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { drawerSheet, rail } from "../styles/markers.stylex.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const MOTION = "@media (prefers-reduced-motion: no-preference)";

const BELOW_SHELL = "@media (min-width: 961px) and (max-width: 1343px)";

const DRAGGED = ":is([data-dragging])";
const TAB_BORDER = "1px";

// WARNING: the drawer tab is fixed over the page's start edge, so a page with one clears it by this much more than the page padding.
const CLEAR_TAB = `calc(${size.tab} + ${space.s2} - ${space.s4})`;
const BAR_SHOWN = ":is([data-visible])";
const PANEL_HEIGHT = `calc(100vh - ${space.s6} - ${size.header})`;

const styles = stylex.create({
  crumbs: {
    margin: `${space.s5} 0 0`,
    gap: `0 ${space.s2}`,
    color: color.textMuted,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
  },
  crumbsFlush: { marginBlockStart: 0 },
  crumb: {
    color: color.textMuted,
    position: "relative",
    "::after": {
      inset: `calc((${size.tap} - 100%) / -2) calc(${space.s1} * -1)`,
      content: '""',
      position: "absolute",
    },
  },
  full: { gridRow: 1, gridColumnEnd: "-1", gridColumnStart: "1" },
  head: {
    gridRow: 2,
    gridColumnEnd: "-1",
    gridColumnStart: "1",
    marginBlockEnd: 0,
    marginBlockStart: space.s4,
  },
  headBeforeText: {
    marginBlockEnd: { default: 0, [media.shell]: space.s6 },
  },
  eyebrow: { margin: 0, color: color.textMuted, fontSize: size.sm },
  title: {
    fontSize: { default: size.xxl, [media.phone]: size.xl },
    marginBlockEnd: space.s2,
  },
  topics: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockEnd: 0,
    marginBlockStart: space.s2,
  },
  subtitle: {
    margin: 0,
    color: color.textMuted,
    fontSize: { default: size.lg, [media.phone]: size.base },
  },
  shell: {
    alignItems: "start",
    display: "grid",
    gridTemplateColumns: {
      default: `${size.panel} ${size.gutter} minmax(0, 1fr)`,
      [media.tablet]: "minmax(0, 1fr)",
      [media.shell]: `${size.panel} ${size.gutter} minmax(0, 1fr) ${size.gutter} ${size.rail}`,
    },
  },
  shellComparing: {
    gridTemplateColumns: {
      [BELOW_SHELL]: "minmax(0, 1fr)",
      default: `${size.panel} ${size.gutter} minmax(0, 1fr)`,
      [media.tablet]: "minmax(0, 1fr)",
      [media.shell]: `${size.panel} ${size.gutter} minmax(0, 1fr) ${size.gutter} ${size.rail}`,
    },
  },
  besideTab: {
    paddingInlineStart: { default: 0, [media.tablet]: CLEAR_TAB },
  },
  besideTabComparing: {
    paddingInlineStart: {
      [BELOW_SHELL]: CLEAR_TAB,
      default: 0,
      [media.tablet]: CLEAR_TAB,
    },
  },
  meta: {
    gridRow: 3,
    gridColumnEnd: "-1",
    gridColumnStart: "1",
    marginBlockEnd: space.s6,
  },
  rail: {
    gridColumn: { default: "1 / -1", [media.shell]: 5 },
    gridRow: { default: 3, [media.shell]: 4 },
    fontSize: size.sm,
    marginBlockEnd: { default: space.s4, [media.shell]: 0 },
    marginBlockStart: { default: 0, [media.shell]: `calc(${space.s2} * -1)` },
    position: { default: "static", [media.shell]: "sticky" },
    top: {
      default: "auto",
      [media.shell]: `calc(${space.s4} + ${size.header})`,
    },
  },
  panel: {
    gridColumn: 1,
    gridRow: 4,
    display: {
      default: null,
      [media.tablet]: "none",
    },
    fontSize: size.sm,
    position: "sticky",
    top: `calc(${space.s4} + ${size.header})`,
  },
  panelComparing: {
    display: {
      [BELOW_SHELL]: "none",
      default: null,
      [media.tablet]: "none",
    },
  },
  viewport: {
    blockSize: "100%",
    paddingBlockEnd: space.s6,
  },
  viewportFixed: { maxBlockSize: PANEL_HEIGHT },
  viewportRail: {
    maxBlockSize: { default: "none", [media.shell]: PANEL_HEIGHT },
    paddingBlockEnd: { default: 0, [media.shell]: space.s6 },
  },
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
  text: {
    gridColumn: { default: 3, [media.tablet]: 1 },
    gridRow: 4,
    minInlineSize: 0,
  },
  textComparing: {
    gridColumn: {
      [BELOW_SHELL]: 1,
      default: "3 / -1",
      [media.tablet]: 1,
    },
  },
  tab: {
    font: "inherit",
    padding: 0,
    borderColor: color.line,
    borderStyle: "solid",
    borderWidth: TAB_BORDER,
    placeItems: "center",
    backgroundColor: color.background,
    blockSize: "5.5rem",
    borderEndEndRadius: size.radius,
    borderInlineStartWidth: 0,
    borderStartEndRadius: size.radius,
    color: {
      default: color.textMuted,
      ":focus-visible": color.text,
      ":hover": color.text,
    },
    cursor: "pointer",
    display: { default: "none", [media.tablet]: "grid" },
    inlineSize: size.tab,
    // WARNING: anchored at the bottom; from the top, a phone's address bar sliding away moves the tab.
    insetBlockEnd: "50lvh",
    insetInlineStart: 0,
    position: "fixed",
    transform: "translateY(50%)",
    visibility: { default: null, ":is([data-open])": "hidden" },
    zIndex: 20,
    "::before": {
      inset: `0 calc(${size.tab} - ${size.tap} - ${TAB_BORDER}) 0 0`,
      content: '""',
      position: "absolute",
    },
  },
  tabComparing: {
    display: { [BELOW_SHELL]: "grid", default: "none", [media.tablet]: "grid" },
  },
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

export const Breadcrumbs = (props: { crumbs: Crumb[]; flush?: boolean }) => (
  <nav
    class={css(styles.crumbs, props.flush === true && styles.crumbsFlush)}
    aria-label="Lokasi"
  >
    <For each={props.crumbs} keyed={false}>
      {(crumb, index) => (
        <>
          {index > 0 && <span aria-hidden="true">›</span>}
          {crumb().href === undefined ? (
            <span>{crumb().label}</span>
          ) : (
            <a class={css(linkStyles.base, styles.crumb)} href={crumb().href}>
              {crumb().label}
            </a>
          )}
        </>
      )}
    </For>
  </nav>
);

const PanelScroll = (props: {
  label: string;
  class?: string;
  fixed?: boolean;
  rail?: boolean;
  children: JSX.Element;
}) => (
  <ScrollArea class={props.class}>
    <ScrollAreaViewport
      render={(viewport) => <aside {...viewport} />}
      aria-label={props.label}
      class={css(
        styles.viewport,
        props.fixed === true && styles.viewportFixed,
        props.rail === true && styles.viewportRail
      )}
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
      class={css(styles.tab, props.comparing && styles.tabComparing)}
      aria-label={`Buka ${props.label.toLowerCase()}`}
    >
      <CaretRight width="15" height="15" aria-hidden="true" />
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
 * A document page: breadcrumbs, the title block, then a side panel beside the text
 * (DESIGN.md "Spacing and layout"). The panel is a fixed column; below the widths CSS names (`media.tablet`, and `BELOW_SHELL` when comparing) the column is hidden and
 * the drawer's tab and sheet take its place. No script chooses between them.
 */
export const DocLayout = (props: {
  crumbs: Crumb[];
  /** No space above the breadcrumbs. */
  flushCrumbs?: boolean;
  /** The line above the title; not shown when it says the same (the UUD's printed title is both). */
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** The topics the document is in, as links under the title. */
  topics?: TopicLink[];
  headMeta: JSX.Element;
  panelLabel: string;
  /** What the panel holds; absent when the page has nothing to move through, which then has no panel and no drawer. */
  panel?: JSX.Element;
  /** The panel is present: its column and its drawer. Set with `panel`. */
  hasPanel?: boolean;
  /** The page is a comparison's: the text spans the rail's column too, and below `media.shell` the panel is in the drawer. */
  comparing?: boolean;
  children: JSX.Element;
}) => {
  const wide = () => props.comparing === true;
  const hasPanel = () => props.hasPanel !== false;
  const [drawerOpen, setDrawerOpen] = createSignal(false);

  return (
    <main
      class={css(
        styles.shell,
        wide() && styles.shellComparing,
        hasPanel() && (wide() ? styles.besideTabComparing : styles.besideTab)
      )}
    >
      <div class={css(styles.full)}>
        <Breadcrumbs crumbs={props.crumbs} flush={props.flushCrumbs} />
      </div>
      <header class={css(styles.head, !wide() && styles.headBeforeText)}>
        <Show when={props.eyebrow !== props.title}>
          <p class={css(styles.eyebrow)}>{props.eyebrow}</p>
        </Show>
        <h1 class={css(styles.title)}>{props.title}</h1>
        <Show when={!wide() && props.subtitle}>
          {(subtitle) => <p class={css(styles.subtitle)}>{subtitle()}</p>}
        </Show>
        <Show
          when={
            !wide() && props.topics !== undefined && props.topics.length > 0
          }
        >
          <p class={css(styles.topics)}>
            {"Topik: "}
            <For each={props.topics}>
              {(topic, index) => (
                <>
                  {index() > 0 && " · "}
                  <a
                    class={css(linkStyles.base, styles.crumb)}
                    href={topic.href}
                  >
                    {topic.name}
                  </a>
                </>
              )}
            </For>
          </p>
        </Show>
      </header>
      <div
        class={css(wide() ? styles.meta : [styles.rail, rail])}
        data-rail={wide() ? undefined : ""}
      >
        <Show when={!wide()} fallback={props.headMeta}>
          <PanelScroll label="Keterangan dan versi" rail>
            {props.headMeta}
          </PanelScroll>
        </Show>
      </div>
      <Show when={hasPanel()}>
        <PanelDrawer
          label={props.panelLabel}
          comparing={wide()}
          open={drawerOpen()}
          onOpenChange={(next) => {
            setDrawerOpen(next);
          }}
        >
          {props.panel}
        </PanelDrawer>
      </Show>
      <div class={css(styles.panel, wide() && styles.panelComparing)}>
        <Show when={hasPanel()}>
          <PanelScroll label={props.panelLabel} fixed>
            {props.panel}
          </PanelScroll>
        </Show>
      </div>
      <div class={css(styles.text, wide() && styles.textComparing)}>
        {props.children}
      </div>
    </main>
  );
};
