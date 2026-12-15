import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import {
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
  useContext,
} from "solid-js";

import { followHeader } from "../lib/header-follow.ts";
import { slashed } from "../lib/paths.ts";
import { ReaderViewContext } from "../lib/reader-view.ts";
import { PERATURAN_PATH } from "../lib/regulations.ts";
import { prefetchSearch } from "../lib/search-data.ts";
import { useSearchSubmit } from "../lib/search-form.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { linkStyles } from "../styles/link.ts";
import { motion } from "../styles/motion.stylex.ts";
import { page } from "../styles/page.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { ReadingSettings } from "./reading-settings.tsx";

const AWAY = ':is([data-mode="pinned"], [data-mode="hidden"])';
const SLIDE = ":is([data-slide])";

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
  slot: {
    blockSize: { default: null, [media.tablet]: size.header },
    display: { default: "contents", [media.tablet]: "block" },
  },
  header: {
    insetInline: {
      default: null,
      [media.tablet]: { [AWAY]: 0, default: null },
    },
    transition: {
      [SLIDE]: `transform ${motion.collapseDuration} ${motion.collapseEasing}`,
      default: null,
      [motion.reduced]: "none",
    },
    backgroundColor: color.background,
    blockSize: size.header,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    position: {
      default: "sticky",
      [media.tablet]: { [AWAY]: "fixed", default: "static" },
    },
    transform: {
      default: null,
      [media.tablet]: {
        default: null,
        ':is([data-mode="hidden"])': "translateY(-100%)",
        ':is([data-mode="pinned"])': "translateY(0)",
      },
    },
    zIndex: 15,
    top: {
      default: 0,
      [media.tablet]: { [AWAY]: 0, default: "auto" },
    },
  },
  bar: {
    marginInline: "auto",
    paddingInline: space.s4,
    alignContent: "center",
    alignItems: "center",
    blockSize: "100%",
    columnGap: space.s3,
    display: "flex",
    flexWrap: "wrap",
    rowGap: space.s2,
  },
  brand: {
    textDecoration: "none",
    color: color.text,
    fontSize: size.lg,
    fontWeight: 700,
    letterSpacing: "-0.01em",
  },
  nav: {
    columnGap: { default: space.s4, [media.phone]: space.s2 },
    display: "flex",
    flexBasis: { default: "auto", [media.tablet]: "100%" },
    marginInlineEnd: { default: space.s3, [media.tablet]: 0 },
    order: { default: 0, [media.tablet]: 1 },
  },
  link: {
    paddingBlock: space.s1,
    textDecoration: "none",
    borderBlockEndColor: {
      default: "transparent",
      ":hover": color.line,
    },
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    color: color.text,
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
  linkActive: {
    borderBlockEndColor: color.accent,
    color: color.accent,
  },
  search: {
    flexBasis: { default: size.search, [media.phone]: 0 },
    flexGrow: { default: 0, [media.phone]: 1 },
    flexShrink: 1,
    marginInlineStart: "auto",
    minWidth: 0,
  },
  settingsEnd: { marginInlineStart: "auto" },
  field: { inlineSize: "100%" },
  form: { margin: 0 },
});

const TRAILING_SLASH = /\/$/u;

const sections = [
  { href: slashed(Router.paths.peraturan), label: "Peraturan" },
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

/** The home page and the Peraturan page have their own search field, so the header drops its own. */
export const SiteHeader = (props: { pending: boolean }) => {
  const location = useLocation();
  const submitSearch = useSearchSubmit();
  const [readerText] = useContext(ReaderViewContext);

  const hasSearch = () =>
    location.pathname !== Router.paths() &&
    location.pathname.replace(TRAILING_SLASH, "") !==
      Router.paths.peraturan.toString();

  const [settingsOpen, setSettingsOpen] = createSignal(false);
  let slot!: HTMLDivElement;
  let header!: HTMLElement;

  onSettled(() => followHeader(header, slot, settingsOpen));

  return (
    <>
      <a class={css(linkStyles.base, styles.skip)} href="#main">
        Langsung ke isi
      </a>
      <div ref={slot} class={css(styles.slot)}>
        <header ref={header} class={css(styles.header)}>
          <div class={css(styles.bar, page.width)}>
            <a class={css(linkStyles.base, styles.brand)} href={Router.paths()}>
              Hukum Rapih
            </a>
            <nav class={css(styles.nav)} aria-label="Utama">
              <For each={sections}>
                {(section) => (
                  <SectionLink href={section.href} label={section.label} />
                )}
              </For>
            </nav>
            <Show when={hasSearch()}>
              <search class={css(styles.search)} aria-label="Cari cepat">
                <form
                  class={css(styles.form)}
                  action={PERATURAN_PATH}
                  method="get"
                  onSubmit={submitSearch}
                >
                  <label class={css(accessibility.visuallyHidden)} for="q">
                    Cari peraturan
                  </label>
                  <input
                    class={css(field.base, styles.field)}
                    id="q"
                    name="q"
                    type="search"
                    placeholder="Cari undang-undang, pasal, kata…"
                    autocomplete="off"
                    onFocus={prefetchSearch}
                  />
                </form>
              </search>
            </Show>
            <div class={css(!hasSearch() && styles.settingsEnd)}>
              <ReadingSettings
                text={readerText()}
                onOpenChange={(open) => {
                  setSettingsOpen(open);
                }}
              />
            </div>
          </div>
        </header>
      </div>
      <Show when={props.pending}>
        <output>Memuat…</output>
      </Show>
    </>
  );
};
