import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, For, onSettled } from "solid-js";

import { followHeader } from "../lib/header-follow.ts";
import { slashed } from "../lib/paths.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { motion } from "../styles/motion.stylex.ts";
import { page } from "../styles/page.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { ReadingSettings } from "./reading-settings.tsx";
import { SearchDialog } from "./search-dialog.tsx";

// WARNING: keep in step with `MIN_WIDTH` in `src/lib/dialog-place.ts`, so the dialog opens at the size of the field.
const SEARCH_WIDTH = "34rem";

const HIDDEN = ":is([data-hidden])";

const styles = stylex.create({
  skip: {
    padding: space.s2,
    backgroundColor: color.background,
    position: "absolute",
    zIndex: 20,
    left: {
      default: -999,
      ":focus": space.s4,
    },
    top: {
      default: 0,
      ":focus": space.s2,
    },
  },
  header: {
    transition: {
      default: `transform ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
    backgroundColor: color.background,
    blockSize: size.header,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    position: "sticky",
    transform: {
      default: null,
      [media.tablet]: { [HIDDEN]: "translateY(-100%)", default: null },
    },
    zIndex: 15,
    top: 0,
  },
  bar: {
    gap: `${space.s2} ${space.s3}`,
    marginInline: "auto",
    paddingInline: space.s4,
    alignContent: "center",
    alignItems: "center",
    blockSize: "100%",
    boxSizing: "border-box",
    columnGap: {
      default: space.s5,
      [media.phone]: space.s3,
    },
    display: "grid",
    gridTemplateColumns: {
      default: "auto minmax(0, 1fr) auto",
      [media.phone]: "auto minmax(0, 1fr)",
    },
    gridTemplateRows: {
      default: null,
      [media.phone]: `repeat(2, ${size.tap})`,
    },
  },
  brand: {
    textDecoration: "none",
    color: color.text,
    fontSize: size.lg,
    fontWeight: 700,
    justifySelf: "start",
    letterSpacing: "-0.01em",
  },
  search: {
    gridColumnStart: 2,
    gridRowStart: 1,
    inlineSize: "100%",
    justifySelf: "center",
    maxInlineSize: SEARCH_WIDTH,
    minWidth: 0,
  },
  end: {
    alignItems: "center",
    columnGap: space.s3,
    display: "flex",
    gridColumnEnd: "-1",
    gridColumnStart: { default: 3, [media.phone]: 1 },
    justifyContent: "space-between",
  },
  nav: { columnGap: space.s4, display: "flex" },
  link: {
    paddingBlock: space.s1,
    textDecoration: "none",
    borderBlockEndColor: {
      default: "transparent",
      ":hover": color.line,
    },
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    borderBlockStartColor: "transparent",
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 2,
    color: color.text,
    fontWeight: 500,
    position: "relative",
    whiteSpace: "nowrap",
    "::before": {
      insetBlock: `calc(-1 * ${space.s2})`,
      insetInline: 0,
      content: '""',
      position: "absolute",
    },
  },
  linkActive: {
    borderBlockEndColor: color.text,
    color: color.text,
  },
});

const TRAILING_SLASH = /\/$/u;

const sections = [
  { href: slashed(Router.paths.peraturan), label: "Peraturan" },
  { href: slashed(Router.paths.topik), label: "Topik" },
  { href: slashed(Router.paths.tentang), label: "Tentang" },
];

const SectionLink = (props: { href: string; label: string }) => {
  const location = useLocation();

  const active = createMemo(() => {
    const section = props.href.replace(TRAILING_SLASH, "");

    return (
      location.pathname === section ||
      location.pathname.startsWith(`${section}/`)
    );
  });

  return (
    <a
      class={css(linkStyles.base, styles.link, active() && styles.linkActive)}
      href={props.href}
      aria-current={active() ? "page" : undefined}
    >
      {props.label}
    </a>
  );
};

/**
 * The site's name, search, sections and settings, on the columns of a document page: the search
 * stands over the text and the sections over the rail. It is the site's only search, the same on
 * every page (decision 0098). */
export const SiteHeader = () => {
  const [settingsOpen, setSettingsOpen] = createSignal(false);
  let header!: HTMLElement;

  onSettled(() => followHeader(header, settingsOpen));

  return (
    <>
      <a class={css(linkStyles.base, styles.skip)} href="#main">
        Langsung ke isi
      </a>
      <header ref={header} class={css(styles.header)}>
        <div class={css(styles.bar, page.width)}>
          <a class={css(linkStyles.base, styles.brand)} href={Router.paths()}>
            Hukum Rapih
          </a>
          <div class={css(styles.search)}>
            <SearchDialog />
          </div>
          <div class={css(styles.end)}>
            <nav class={css(styles.nav)} aria-label="Utama">
              <For each={sections}>
                {(section) => (
                  <SectionLink href={section.href} label={section.label} />
                )}
              </For>
            </nav>
            <ReadingSettings
              onOpenChange={(open) => {
                setSettingsOpen(open);
              }}
            />
          </div>
        </div>
      </header>
    </>
  );
};
