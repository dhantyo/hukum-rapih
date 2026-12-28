import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";
import type { ParentProps } from "solid-js";

import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const CITE_WIDTH = "10rem";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderBlockStartColor: color.lineStrong,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
  },
  strong: { color: color.text, fontWeight: 600 },
  row: {
    gridTemplateAreas: {
      default: '"cite main status"',
      [media.phone]: '"cite status" "main main"',
    },
    paddingBlock: space.s3,
    paddingInline: { default: space.s3, [media.phone]: 0 },
    alignItems: "baseline",
    backgroundColor: {
      default: null,
      ":hover": {
        default: color.backgroundSubtle,
        [media.phone]: "transparent",
      },
    },
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    columnGap: space.s4,
    display: "grid",
    gridTemplateColumns: {
      default: `${CITE_WIDTH} minmax(0, 1fr) auto`,
      [media.phone]: "minmax(0, 1fr) auto",
    },
    position: "relative",
    rowGap: space.s1,
  },
  cite: {
    gridArea: "cite",
    color: color.textMuted,
    fontSize: size.sm,
  },
  main: { gridArea: "main", maxInlineSize: "60rem" },
  title: {
    textDecoration: { default: "none", ":hover": "underline" },
    fontWeight: 600,
    scrollMarginBlockStart: {
      default: size.header,
      [media.tablet]: `calc(${size.header} + 7rem)`,
    },
    "::after": { inset: 0, content: '""', position: "absolute" },
  },
  meta: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s1,
  },
  status: {
    gridArea: "status",
    color: color.textMuted,
    fontSize: size.sm,
    textAlign: "end",
  },
});

/** What a list tells about a law beside its title, citation and status. */
export const lawFacts = (law: {
  date: string | null;
  amends: readonly string[];
  hasText: boolean;
}) =>
  [
    isPresent(law.date) ? `ditetapkan ${law.date}` : null,
    law.amends.length > 0 ? `mengubah ${law.amends.join(", ")}` : null,
    law.hasText ? null : "belum ada teks",
  ].filter(isPresent);

export const LawRowList = (props: ParentProps) => (
  <ul class={css(styles.list)}>{props.children}</ul>
);

/** The status at the end of a row that needs the ink: a bill under discussion. */
export const LawRowFlag = (props: ParentProps) => (
  <strong class={css(styles.strong)}>{props.children}</strong>
);

/**
 * One law or bill of a list in fixed columns: its citation, its title with the facts under it, and
 * its status at the end. The title's link covers the row, so a click anywhere opens the law.
 */
export const LawRowItem = (props: {
  href: string;
  cite: JSX.Element;
  title: JSX.Element;
  status: JSX.Element;
  /** The common name, which opens the line of facts under the title. */
  short: JSX.Element | null;
  facts: readonly string[];
}) => (
  <li class={css(styles.row)}>
    <span class={css(styles.cite)}>{props.cite}</span>
    <div class={css(styles.main)}>
      <a class={css(linkStyles.base, styles.title)} href={props.href}>
        {props.title}
      </a>
      <Show when={props.short !== null || props.facts.length > 0}>
        <div class={css(styles.meta)}>
          <Show when={props.short}>
            <strong class={css(styles.strong)}>{props.short}</strong>
            <Show when={props.facts.length > 0}>{" · "}</Show>
          </Show>
          {props.facts.join(" · ")}
        </div>
      </Show>
    </div>
    <span class={css(styles.status)}>{props.status}</span>
  </li>
);
