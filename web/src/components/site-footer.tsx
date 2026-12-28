import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";
import ArrowSquareOut from "~icons/ph/arrow-square-out";

import { JENIS } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { BILLS_URL, regulationsUrl } from "../lib/regulations.ts";
import { helpSections } from "../lib/site-sections.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { page } from "../styles/page.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const REPOSITORY = "https://github.com/dhantyo/hukum-rapih";

const styles = stylex.create({
  footer: {
    backgroundColor: color.backgroundSubtle,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    fontSize: size.sm,
    marginBlockStart: space.s8,
  },
  inner: {
    marginInline: "auto",
    paddingInline: space.s4,
    boxSizing: "border-box",
    paddingBlockEnd: space.s6,
    paddingBlockStart: space.s7,
  },
  columns: {
    columnGap: { default: space.s7, [media.tablet]: space.s5 },
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto auto auto",
      [media.tablet]: "repeat(2, minmax(0, 1fr))",
    },
    rowGap: space.s6,
  },
  about: {
    gridColumnEnd: { default: null, [media.tablet]: "-1" },
    gridColumnStart: { default: null, [media.tablet]: 1 },
    maxWidth: size.measure,
  },
  name: {
    marginBlock: 0,
    fontSize: size.lg,
    fontWeight: 700,
    letterSpacing: "-0.01em",
  },
  note: {
    color: color.textMuted,
    marginBlockEnd: 0,
    marginBlockStart: space.s3,
  },
  caution: { fontWeight: 600, marginBlockEnd: 0, marginBlockStart: space.s3 },
  heading: { fontWeight: 600, marginBlockEnd: space.s2, marginBlockStart: 0 },
  list: { margin: 0, padding: 0, listStyle: "none" },
  link: {
    paddingBlock: space.s1,
    alignItems: "center",
    boxSizing: "border-box",
    columnGap: space.s2,
    display: "inline-flex",
    minBlockSize: { default: space.s6, [media.tablet]: size.tap },
  },
  icon: { blockSize: "1rem", flexShrink: 0, inlineSize: "1rem" },
  licence: {
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    color: color.textMuted,
    marginBlockEnd: 0,
    marginBlockStart: space.s6,
    paddingBlockStart: space.s4,
  },
});

const kinds = [
  { href: regulationsUrl({ jenis: "uu" }), label: JENIS.uu.label },
  { href: regulationsUrl({ jenis: "pp" }), label: JENIS.pp.label },
  { href: regulationsUrl({ jenis: "perpres" }), label: JENIS.perpres.label },
  { href: BILLS_URL, label: "Rancangan Undang-Undang" },
];

const projectPages = [
  { href: `${REPOSITORY}/issues`, label: "Laporkan kesalahan teks" },
  { href: REPOSITORY, label: "Kode dan data di GitHub" },
];

const LinkGroup = (props: { heading: string; children: JSX.Element }) => (
  <nav aria-label={props.heading}>
    <p class={css(styles.heading)}>{props.heading}</p>
    <ul class={css(styles.list)}>{props.children}</ul>
  </nav>
);

/** What the text is worth, the main kinds of law, the ways to get help, and where to report an error in the text (decision 0105). */
export const SiteFooter = () => (
  <footer class={css(styles.footer)}>
    <div class={css(styles.inner, page.width)}>
      <div class={css(styles.columns)}>
        <div class={css(styles.about)}>
          <p class={css(styles.name)}>Hukum Rapih</p>
          <p class={css(styles.note)}>
            Teks peraturan dan rancangan undang-undang Indonesia apa adanya dari
            sumber resminya, dengan tautan ke berkas asli dan salinan arsipnya.
            Teks diambil otomatis dari PDF dan bisa memuat kesalahan baca.
          </p>
          <p class={css(styles.caution)}>
            PDF resminya yang berlaku. Ini bukan nasihat hukum.
          </p>
        </div>
        <LinkGroup heading="Jenis peraturan">
          <For each={kinds}>
            {(kind) => (
              <li>
                <a class={css(linkStyles.base, styles.link)} href={kind.href}>
                  {kind.label}
                </a>
              </li>
            )}
          </For>
        </LinkGroup>
        <LinkGroup heading="Butuh bantuan?">
          <For each={helpSections}>
            {(section) => (
              <li>
                <a
                  class={css(linkStyles.base, styles.link)}
                  href={section.href}
                >
                  {section.label}
                </a>
              </li>
            )}
          </For>
        </LinkGroup>
        <LinkGroup heading="Proyek terbuka">
          <li>
            <a
              class={css(linkStyles.base, styles.link)}
              href={slashed(Router.paths.tentang)}
            >
              Tentang proyek ini
            </a>
          </li>
          <For each={projectPages}>
            {(projectPage) => (
              <li>
                <a
                  class={css(linkStyles.base, styles.link)}
                  href={projectPage.href}
                  target="_blank"
                  rel="noopener"
                  aria-label={`${projectPage.label} (tab baru)`}
                >
                  {projectPage.label}
                  <ArrowSquareOut class={css(styles.icon)} aria-hidden="true" />
                </a>
              </li>
            )}
          </For>
        </LinkGroup>
      </div>
      <p class={css(styles.licence)}>Data CC0 · kode AGPL-3.0</p>
    </div>
  </footer>
);
