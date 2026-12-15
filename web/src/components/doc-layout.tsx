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
import {
  createEffect,
  createSignal,
  For,
  onSettled,
  Show,
  useContext,
} from "solid-js";

import type { Crumb } from "../lib/document-view.ts";
import { ReaderViewContext } from "../lib/reader-view.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { css } from "../styles/css.ts";
import { headerOffset } from "../styles/header-offset.stylex.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { underHeader } from "../styles/under-header.ts";

const MOTION = "@media (prefers-reduced-motion: no-preference)";
const TABLET_QUERY = "(max-width: 960px)";
const NARROW = "@media (min-width: 961px) and (max-width: 1499px)";
const NARROW_QUERY = NARROW.replace("@media ", "");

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
  head: {
    marginBlock: `${space.s4} ${space.s6}`,
    maxInlineSize: {
      default: `calc(${size.panel} + ${size.gutter} + ${size.measure})`,
      [media.tablet]: "none",
    },
  },
  headWide: { maxInlineSize: "none" },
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
  doc: { display: "block" },
  group: {
    alignItems: "start",
    columnGap: size.gutter,
    display: "grid",
    gridTemplateColumns: {
      default: `${size.panel} minmax(0, 1fr)`,
      [media.tablet]: "minmax(0, 1fr)",
    },
  },
  groupComparing: {
    gridTemplateColumns: {
      [NARROW]: "minmax(0, 1fr)",
      default: `${size.panel} minmax(0, 1fr)`,
      [media.tablet]: "minmax(0, 1fr)",
    },
  },
  panel: {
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
      [NARROW]: "none",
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
  textWide: {
    marginInlineStart: {
      [NARROW]: 0,
      default: `calc(${space.s5} - ${size.gutter})`,
      [media.tablet]: 0,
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

const PanelDrawer = (props: { label: string; children: JSX.Element }) => {
  const [open, setOpen] = createSignal(false);

  return (
    <Drawer
      side="left"
      open={open()}
      onOpenChange={(next) => {
        setOpen(next);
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
            setOpen(false);
          }
        }}
      >
        <div class={css(styles.sheetBar)}>
          <DrawerTitle class={css(styles.sheetTitle)}>
            {props.label}
          </DrawerTitle>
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
};

const PanelGroup = (props: {
  label: string;
  drawer: boolean;
  comparing: boolean;
  wideColumns: boolean;
  panel: JSX.Element;
  children: JSX.Element;
}) => (
  <div class={css(styles.group, props.comparing && styles.groupComparing)}>
    <div
      class={css(
        underHeader.offset,
        styles.panel,
        props.comparing && styles.panelComparing
      )}
    >
      <Show when={!props.drawer}>
        <PanelScroll label={props.label} fixed>
          {props.panel}
        </PanelScroll>
      </Show>
    </div>
    <div class={css(props.wideColumns && styles.textWide)}>
      {props.children}
    </div>
  </div>
);

// WARNING: keep in step with the NARROW and tablet rules of `group`, `panel` and `textWide`, which serve the HTML sent before the script runs.
const useDrawer = (comparing: () => boolean) => {
  const tablet = useMedia(TABLET_QUERY);
  const narrow = useMedia(NARROW_QUERY);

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
  panel: JSX.Element;
  /** The page holds a comparison: the panel moves into the drawer below 1500px and the text starts flush there. */
  comparing?: boolean;
  /** The page holds wide comparison columns: the text starts flush at every width so columns align with the grid. */
  wideColumns?: boolean;
  children: JSX.Element;
}) => {
  const [, setReaderText] = useContext(ReaderViewContext);
  const drawer = useDrawer(() => props.comparing === true);
  const wide = () => props.comparing === true || props.wideColumns === true;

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
    <main data-reading={wide() ? undefined : ""}>
      <Breadcrumbs crumbs={props.crumbs} flush={props.flushCrumbs} />
      <header class={css(styles.head, wide() && styles.headWide)}>
        <p class={css(styles.eyebrow)}>{props.eyebrow}</p>
        <h1 class={css(styles.title)}>{props.title}</h1>
        <Show when={props.subtitle}>
          {(subtitle) => <p class={css(styles.subtitle)}>{subtitle()}</p>}
        </Show>
        {props.headMeta}
      </header>
      <div class={css(styles.doc)}>
        <Show when={drawer()}>
          <PanelDrawer label={props.panelLabel}>{props.panel}</PanelDrawer>
        </Show>
        <PanelGroup
          label={props.panelLabel}
          drawer={drawer()}
          comparing={props.comparing === true}
          wideColumns={props.wideColumns === true}
          panel={props.panel}
        >
          {props.children}
        </PanelGroup>
      </div>
    </main>
  );
};
