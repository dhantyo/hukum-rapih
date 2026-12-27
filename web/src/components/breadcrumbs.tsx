import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { Crumb } from "../lib/document-view.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    gap: `${space.s1} ${space.s2}`,
    listStyle: "none",
    color: color.textMuted,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
  },
  item: { columnGap: space.s2, display: "flex", minWidth: 0 },
  here: { color: color.text, overflowWrap: "anywhere" },
});

const HOME: Crumb = { href: Router.paths(), label: "Beranda" };

/**
 * Where the page stands on the site (decision 0093): the home page, each page above this one as a
 * link, then this page as text. `crumbs` starts below the home page and ends with this page.
 */
export const Breadcrumbs = (props: { crumbs: Crumb[] }) => (
  <nav aria-label="Lokasi">
    <ol class={css(styles.list)}>
      <For each={[HOME, ...props.crumbs]} keyed={false}>
        {(crumb, index) => (
          <li class={css(styles.item)}>
            <Show
              when={crumb().href}
              fallback={
                <span class={css(styles.here)} aria-current="page">
                  {crumb().label}
                </span>
              }
            >
              {(href) => (
                <a class={css(linkStyles.base, linkStyles.quiet)} href={href()}>
                  {crumb().label}
                </a>
              )}
            </Show>
            <Show when={index < props.crumbs.length}>
              <span aria-hidden="true">›</span>
            </Show>
          </li>
        )}
      </For>
    </ol>
  </nav>
);
