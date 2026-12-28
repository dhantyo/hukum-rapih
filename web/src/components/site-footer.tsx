import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import { footerSections } from "../lib/site-sections.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { page } from "../styles/page.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const REPOSITORY = "https://github.com/dhantyo/hukum-rapih";

const styles = stylex.create({
  footer: {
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
    paddingBlockStart: space.s6,
  },
  columns: {
    columnGap: space.s7,
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto auto",
      [media.tablet]: "repeat(2, minmax(0, 1fr))",
    },
    rowGap: space.s5,
  },
  about: {
    gridColumn: { default: null, [media.tablet]: "1 / -1" },
    maxWidth: size.measure,
  },
  brand: {
    margin: 0,
    fontSize: size.lg,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    marginBlockEnd: space.s2,
  },
  text: { margin: 0, color: color.textMuted },
  heading: { margin: 0, fontWeight: 600, marginBlockEnd: space.s1 },
  list: { margin: 0, padding: 0, listStyleType: "none" },
  link: {
    paddingBlock: space.s1,
    textDecoration: { default: "none", ":hover": "underline" },
    color: { default: color.textMuted, ":hover": color.text },
    display: "inline-block",
  },
  notice: {
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockEnd: 0,
    marginBlockStart: space.s6,
    paddingBlockStart: space.s4,
    paddingInlineEnd: `calc(${size.launcher} + ${space.s4})`,
  },
});

const projectLinks = [
  { href: REPOSITORY, label: "Kode dan data di GitHub" },
  { href: `${REPOSITORY}/blob/main/data/LICENSE`, label: "Data: CC0" },
  { href: `${REPOSITORY}/blob/main/LICENSE`, label: "Kode: AGPL-3.0" },
];

const LinkColumn = (props: {
  heading: string;
  links: { href: string; label: string }[];
}) => (
  <nav aria-label={props.heading}>
    <p class={css(styles.heading)}>{props.heading}</p>
    <ul class={css(styles.list)}>
      <For each={props.links}>
        {(link) => (
          <li>
            <a class={css(linkStyles.base, styles.link)} href={link.href}>
              {link.label}
            </a>
          </li>
        )}
      </For>
    </ul>
  </nav>
);

export const SiteFooter = () => (
  <footer class={css(styles.footer)}>
    <div class={css(styles.inner, page.width)}>
      <div class={css(styles.columns)}>
        <div class={css(styles.about)}>
          <p class={css(styles.brand)}>Hukum Rapih</p>
          <p class={css(styles.text)}>
            Teks peraturan dan rancangan undang-undang Indonesia apa adanya dari
            sumber resminya, dengan tautan ke berkas asli dan salinan arsipnya.
          </p>
        </div>
        <LinkColumn heading="Jelajahi" links={footerSections} />
        <LinkColumn heading="Proyek terbuka" links={projectLinks} />
      </div>
      <p class={css(styles.notice)}>
        Teks diambil otomatis dari PDF dan bisa memuat kesalahan baca; PDF
        resminya yang berlaku. Ini bukan nasihat hukum.
      </p>
    </div>
  </footer>
);
