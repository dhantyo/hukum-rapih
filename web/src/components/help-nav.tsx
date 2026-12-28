import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import { helpSections, isWithin } from "../lib/site-sections.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  nav: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    columnGap: { default: space.s5, [media.phone]: space.s4 },
    display: "flex",
    marginBlockEnd: space.s5,
  },
  link: {
    textDecoration: "none",
    alignItems: "center",
    borderBlockEndColor: { default: "transparent", ":hover": color.lineStrong },
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    color: { default: color.textMuted, ":hover": color.text },
    display: "inline-flex",
    fontSize: size.sm,
    fontWeight: 600,
    marginBlockEnd: -1,
    minBlockSize: size.tap,
    whiteSpace: "nowrap",
  },
  current: { borderBlockEndColor: color.text, color: color.text },
});

/** The three ways to get help, side by side at the top of each of their pages, so a reader on one finds the others. */
export const HelpNav = () => {
  const location = useLocation();

  return (
    <nav class={css(styles.nav)} aria-label="Cara mendapat bantuan">
      <For each={helpSections}>
        {(section) => {
          const current = () => isWithin(location.pathname, section.href);

          return (
            <a
              class={css(
                linkStyles.base,
                styles.link,
                current() && styles.current
              )}
              href={section.href}
              aria-current={current() ? "page" : undefined}
            >
              {section.label}
            </a>
          );
        }}
      </For>
    </nav>
  );
};
