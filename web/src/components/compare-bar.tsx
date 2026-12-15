import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createEffect, Show } from "solid-js";

import { createColumnSwap } from "../lib/column-swap.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { headerOffset } from "../styles/header-offset.stylex.ts";
import { linkStyles } from "../styles/link.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";
import { underHeader } from "../styles/under-header.ts";
import { Legend } from "./compare-block.tsx";
import { LabelledCheckbox } from "./labelled-checkbox.tsx";

const SEPARATOR = ",";

const styles = stylex.create({
  root: {
    paddingBlock: `${space.s3} ${space.s2}`,
    backgroundColor: color.background,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockEnd: space.s5,
  },
  sticky: {
    position: { default: "sticky", [media.tablet]: "static" },
    zIndex: 4,
    top: headerOffset["--header-shown"],
  },
  top: {
    gap: `${space.s1} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  title: { margin: 0, fontSize: size.base, fontWeight: 600 },
  summary: { color: color.textMuted },
  actions: {
    gap: `${space.s1} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    marginInlineStart: { default: "auto", [media.tablet]: 0 },
  },
  close: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s3,
    textDecoration: "none",
    alignItems: "center",
    display: "inline-flex",
    minBlockSize: space.s6,
  },
  swap: {
    gap: space.s2,
    alignItems: "center",
    display: "inline-flex",
  },
});

const SwapIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path
      d="M3 6h10m0 0-2.5-2.5M13 6l-2.5 2.5M13 10H3m0 0 2.5-2.5M3 10l2.5 2.5"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
);

const SwapLink = (props: {
  ids: string[];
  href: (ids: string[]) => string;
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const first = () => props.ids[0];
  const second = () => props.ids[1];

  const columns = createColumnSwap(() => {
    navigate(`${location.pathname}${props.href([second(), first()])}`, {
      scroll: false,
    });
  });

  createEffect(
    () => props.ids.join(SEPARATOR),
    () => {
      columns.reset();
    }
  );

  return (
    <a
      class={css(button.base, styles.swap)}
      href={props.href([second(), first()])}
      title="Tukar kolom kiri dan kanan"
      noscroll
      target="_self"
      onClick={(event) => {
        event.preventDefault();
        columns.swap();
      }}
    >
      <SwapIcon />
      Tukar kolom
    </a>
  );
};

/**
 * The bar of every comparison: its title and summary, what to show (changed pasal only), the swap,
 * the way out, and what the marks mean. The two versions are chosen on the version strip, not
 * here. `children` are more controls (a filter, quick choices); `href` is the address of a choice
 * of the two versions.
 */
export const CompareBar = (props: {
  ids: string[];
  href: (ids: string[]) => string;
  summary: string;
  /** Pinned under the site header while the text scrolls (the reading view). */
  sticky?: boolean;
  /** Whether unchanged pasal are currently hidden. */
  onlyChanged?: boolean;
  /** When set, offers to hide the pasal that did not change (a comparison inside the text). */
  onOnlyChanged?: (onlyChanged: boolean) => void;
  /** Offers a way back to the page without the comparison. */
  closable?: boolean;
  children?: JSX.Element;
}) => (
  <section
    class={css(
      styles.root,
      props.sticky === true && [styles.sticky, underHeader.offset]
    )}
    aria-labelledby="cmp-title"
    data-cmp-bar
  >
    <div class={css(styles.top)}>
      <h2 id="cmp-title" class={css(styles.title)}>
        Bandingkan versi
      </h2>
      <output class={css(styles.summary)}>{props.summary}</output>
      <div class={css(styles.actions)}>
        <Show when={props.onOnlyChanged !== undefined}>
          <LabelledCheckbox
            flush
            label="Yang berubah saja"
            checked={props.onlyChanged === true}
            onChange={(next) => {
              props.onOnlyChanged?.(next);
            }}
          />
        </Show>
        <SwapLink ids={props.ids} href={props.href} />
        <Show when={props.closable}>
          <a
            class={css(linkStyles.base, styles.close)}
            href="./"
            target="_self"
          >
            Tutup
          </a>
        </Show>
      </div>
    </div>
    <Legend />
    {props.children}
  </section>
);
