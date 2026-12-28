import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";
import ArrowsLeftRight from "~icons/ph/arrows-left-right";

import type { Mark } from "../lib/compared-pasal.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";
import { Legend } from "./compare-block.tsx";
import { LabelledCheckbox } from "./labelled-checkbox.tsx";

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
    top: size.header,
  },
  top: {
    gap: `${space.s2} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  title: { margin: 0, fontSize: size.lg, fontWeight: 600 },
  guide: {
    margin: 0,
    marginBlock: `${space.s2} ${space.s3}`,
    color: color.textMuted,
  },
  summary: {
    color: color.textMuted,
    display: "block",
    marginBlockStart: space.s2,
  },
  actions: {
    gap: `${space.s1} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    marginInlineStart: { default: "auto", [media.tablet]: 0 },
  },
  swap: {
    gap: space.s2,
    alignItems: "center",
    display: "inline-flex",
  },
});

const SwapLink = (props: {
  ids: string[];
  href: (ids: string[]) => string;
}) => (
  <a
    class={css(button.base, styles.swap)}
    href={props.href(props.ids.toReversed())}
    title="Tukar kolom kiri dan kanan"
    noscroll
  >
    <ArrowsLeftRight width="16" height="16" aria-hidden="true" />
    Tukar kolom
  </a>
);

/**
 * The bar of every comparison: its title, what to show (changed pasal only), the swap,
 * the way out, and what changed in the colours the text uses. The two versions are chosen in the
 * headings of the columns, not here; `href` is the address of a choice of the two versions.
 */
export const CompareBar = (props: {
  ids: string[];
  href: (ids: string[]) => string;
  summary: string;
  /** How many pasal each kind of change touched; absent until two versions are compared. */
  counts?: Record<Mark, number>;
  /** Pinned under the site header while the text scrolls (the reading view). */
  sticky?: boolean;
  /** Whether unchanged pasal are currently hidden. */
  onlyChanged?: boolean;
  /** When set, offers to hide the pasal that did not change (a comparison inside the text). */
  onOnlyChanged?: (onlyChanged: boolean) => void;
}) => (
  <section
    class={css(styles.root, props.sticky === true && styles.sticky)}
    aria-labelledby="cmp-title"
    data-cmp-bar
  >
    <div class={css(styles.top)}>
      <h2 id="cmp-title" class={css(styles.title)}>
        Perbandingan dua versi
      </h2>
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
        <a class={css(button.base)} href="../">
          Kembali ke teks
        </a>
      </div>
    </div>
    <p class={css(styles.guide)}>
      Dua versi teks yang sama, bersebelahan. Bagian yang berbeda diberi warna.
    </p>
    <Show when={props.counts}>{(counts) => <Legend counts={counts()} />}</Show>
    <output class={css(styles.summary)}>{props.summary}</output>
  </section>
);
