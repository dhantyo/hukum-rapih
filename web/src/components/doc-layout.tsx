import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Button } from "@ui-sdk/solid/button";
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
import {
  createEffect,
  createSignal,
  For,
  onSettled,
  Show,
  useContext,
} from "solid-js";

import type { Crumb } from "../lib/document-view.ts";
import { createFitsWindow } from "../lib/fits-window.ts";
import { ReaderViewContext } from "../lib/reader-view.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { css } from "../styles/css.ts";
import { headerOffset } from "../styles/header-offset.stylex.ts";
import { linkStyles } from "../styles/link.ts";
import { rail } from "../styles/markers.stylex.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { underHeader } from "../styles/under-header.ts";

const MOTION = "@media (prefers-reduced-motion: no-preference)";
const TABLET_QUERY = "(max-width: 960px)";

const BELOW_SHELL = "@media (min-width: 961px) and (max-width: 1343px)";
const BELOW_SHELL_QUERY = BELOW_SHELL.replace("@media ", "");

const DRAGGED = ":is([data-dragging])";
const TAB_BORDER = "1px";
const BAR_SHOWN = ":is([data-visible])";
const PANEL_HEIGHT = `calc(100vh - ${space.s6} - ${headerOffset["--header-shown"]})`;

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
    marginBlockEnd: { default: space.s6, [media.shell]: 0 },
    marginBlockStart: { default: 0, [media.shell]: `calc(${space.s2} * -1)` },
  },
  railSticky: {
    position: { default: "static", [media.shell]: "sticky" },
    top: {
      default: "auto",
      [media.shell]: `calc(${space.s4} + ${headerOffset["--header-shown"]})`,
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
    top: `calc(${space.s4} + ${headerOffset["--header-shown"]})`,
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
  bar: {
    borderRadius: size.radius,
    transition: { [MOTION]: "opacity 0.15s ease", default: null },
    inlineSize: space.s1,
    opacity: { [BAR_SHOWN]: 1, default: 0 },
    translate: `${space.s2} 0`,
  },
  thumb: {
    borderRadius: size.radius,
    backgroundColor: { [DRAGGED]: color.accent, default: color.lineStrong },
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
    blockSize: space.s8,
    borderEndEndRadius: size.radius,
    borderInlineStartWidth: 0,
    borderStartEndRadius: size.radius,
    color: {
      default: color.textMuted,
      ":focus-visible": color.accent,
      ":hover": color.accent,
    },
    cursor: "pointer",
    display: "grid",
    inlineSize: size.tab,
    insetBlockStart: "50%",
    insetInlineStart: 0,
    position: "fixed",
    transform: "translateY(-50%)",
    visibility: { default: null, ":is([data-open])": "hidden" },
    zIndex: 20,
    "::before": {
      inset: `0 calc(${size.tab} - ${size.tap} - ${TAB_BORDER}) 0 0`,
      content: '""',
      position: "absolute",
    },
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
  sheetBar: {
    gap: space.s2,
    paddingBlock: space.s2,
    alignItems: "center",
    backgroundColor: color.background,
    display: "flex",
    flexShrink: 0,
    justifyContent: "space-between",
    marginBlockEnd: space.s3,
  },
  sheetTitle: {
    margin: 0,
    fontSize: size.base,
    fontWeight: 600,
  },
  where: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s2,
    paddingInline: space.s3,
    alignItems: "center",
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    cursor: "pointer",
    display: "flex",
    fontSize: size.sm,
    inlineSize: "100%",
    marginBlockEnd: space.s4,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    position: "sticky",
    textAlign: "start",
    zIndex: 5,
    top: headerOffset["--header-shown"],
  },
  whereText: {
    overflow: "hidden",
    flexGrow: 1,
    minInlineSize: 0,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  wherePasal: { color: color.textMuted, flexShrink: 0 },
  closeButton: {
    padding: 0,
    borderRadius: size.radius,
    borderWidth: 0,
    placeItems: "center",
    backgroundColor: "transparent",
    blockSize: size.tap,
    color: {
      default: color.textMuted,
      ":hover": color.accent,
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

const useMedia = (query: string) => {
  const [matches, setMatches] = createSignal(false);

  onSettled(() => {
    const list = matchMedia(query);

    const update = () => {
      setMatches(list.matches);
    };

    update();
    list.addEventListener("change", update);

    return () => {
      list.removeEventListener("change", update);
    };
  });

  return matches;
};

const PanelDrawer = (props: {
  label: string;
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
      class={css(styles.tab)}
      aria-label={`Buka ${props.label.toLowerCase()}`}
    >
      <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true">
        <path
          d="M3 3.5 7.5 8 3 12.5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </DrawerTrigger>
    <DrawerBackdrop class={css(styles.backdrop)} />
    <DrawerContent
      class={css(styles.sheet)}
      onClick={(event: MouseEvent) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a[href]") !== null
        ) {
          props.onOpenChange(false);
        }
      }}
    >
      <div class={css(styles.sheetBar)}>
        <DrawerTitle class={css(styles.sheetTitle)}>{props.label}</DrawerTitle>
        <DrawerClose class={css(styles.closeButton)} aria-label="Tutup">
          <span aria-hidden="true">×</span>
        </DrawerClose>
      </div>
      <PanelScroll label={props.label} class={css(styles.sheetScroll)}>
        {props.children}
      </PanelScroll>
    </DrawerContent>
  </Drawer>
);

// WARNING: keep in step with the BELOW_SHELL and tablet rules of `shellComparing`, `panelComparing` and `textComparing`, which serve the HTML sent before the script runs.
const useDrawer = (comparing: () => boolean) => {
  const tablet = useMedia(TABLET_QUERY);
  const narrow = useMedia(BELOW_SHELL_QUERY);

  return () => tablet() || (comparing() && narrow());
};

/**
 * A document page: breadcrumbs, the title block, then a side panel beside the text
 * (DESIGN.md "Spacing and layout"). The panel is fixed; a drawer takes its place on a tablet.
 */
export const DocLayout = (props: {
  crumbs: Crumb[];
  /** No space above the breadcrumbs. */
  flushCrumbs?: boolean;
  eyebrow: string;
  title: string;
  subtitle?: string;
  headMeta: JSX.Element;
  /** The text on this page: the settings (the gear) in the header then offer its parts. */
  text?: TextOutline;
  panelLabel: string;
  /** What the panel holds; absent when the page has nothing to move through, which then has no panel and no drawer. */
  panel?: JSX.Element;
  /** The panel is present: its column and its drawer. Set with `panel`. */
  hasPanel?: boolean;
  /** Where the reader is in the text, for the line above it that opens the drawer (shown only where the panel is in the drawer). */
  where?: { chapter?: string; heading?: string; pasal?: string };
  /** The page holds a comparison: the text spans the rail's column too, and below `media.shell` the panel is in the drawer. */
  comparing?: boolean;
  /** The page holds wide comparison columns: laid out as a comparison. */
  wideColumns?: boolean;
  children: JSX.Element;
}) => {
  const [, setReaderText] = useContext(ReaderViewContext);
  const wide = () => props.comparing === true || props.wideColumns === true;
  const drawer = useDrawer(wide);
  const hasPanel = () => props.hasPanel !== false;
  const [railEl, setRailEl] = createSignal<HTMLDivElement>();
  const railFits = createFitsWindow(railEl);
  const [drawerOpen, setDrawerOpen] = createSignal(false);

  createEffect(
    () => props.text,
    (text) => {
      setReaderText(text);

      return () => {
        setReaderText(undefined);
      };
    }
  );

  return (
    <main class={css(styles.shell, wide() && styles.shellComparing)}>
      <div class={css(styles.full)}>
        <Breadcrumbs crumbs={props.crumbs} flush={props.flushCrumbs} />
      </div>
      <header class={css(styles.head, !wide() && styles.headBeforeText)}>
        <Show when={!wide()}>
          <p class={css(styles.eyebrow)}>{props.eyebrow}</p>
        </Show>
        <h1 class={css(styles.title)}>{props.title}</h1>
        <Show when={!wide() && props.subtitle}>
          {(subtitle) => <p class={css(styles.subtitle)}>{subtitle()}</p>}
        </Show>
      </header>
      <div
        ref={(element) => {
          setRailEl(element);
        }}
        class={css(
          wide()
            ? styles.meta
            : [
                underHeader.offset,
                styles.rail,
                railFits() && styles.railSticky,
                rail,
              ]
        )}
        data-rail={wide() ? undefined : ""}
      >
        {props.headMeta}
      </div>
      <Show when={drawer() && hasPanel()}>
        <PanelDrawer
          label={props.panelLabel}
          open={drawerOpen()}
          onOpenChange={(next) => {
            setDrawerOpen(next);
          }}
        >
          {props.panel}
        </PanelDrawer>
      </Show>
      <div
        class={css(
          underHeader.offset,
          styles.panel,
          wide() && styles.panelComparing
        )}
      >
        <Show when={!drawer() && hasPanel()}>
          <PanelScroll label={props.panelLabel} fixed>
            {props.panel}
          </PanelScroll>
        </Show>
      </div>
      <div class={css(styles.text, wide() && styles.textComparing)}>
        <Show when={drawer() ? props.where : undefined}>
          {(where) => (
            <Button
              class={css(underHeader.offset, styles.where)}
              aria-label={`${props.panelLabel}: ${[where().chapter, where().pasal].filter(Boolean).join(", ")}`}
              onClick={() => {
                setDrawerOpen(true);
              }}
            >
              <span class={css(styles.whereText)}>
                {where().chapter === undefined
                  ? props.panelLabel
                  : `${where().chapter}${where().heading === undefined ? "" : ` ${where().heading}`}`}
              </span>
              <span class={css(styles.wherePasal)}>{where().pasal}</span>
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                aria-hidden="true"
              >
                <path
                  d="m4 6 4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </Button>
          )}
        </Show>
        {props.children}
      </div>
    </main>
  );
};
