import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  row: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s2,
  },
  state: { color: color.text, fontWeight: 600 },
});

/** Laws named in a line: "UU 1/2024", "UU 1/2024 dan UU 2/2025", each a link when it has one, in `class` when given. */
export const Names = (props: {
  items: { label: string; href?: string }[];
  class?: string;
}) => (
  <For each={props.items}>
    {(item, index) => (
      <>
        {index() > 0 && (index() === props.items.length - 1 ? " dan " : ", ")}
        {isPresent(item.href) ? (
          <a class={props.class ?? linkClass} href={item.href}>
            {item.label}
          </a>
        ) : (
          item.label
        )}
      </>
    )}
  </For>
);

/**
 * The one line that says where a document stands and nothing else: its state in bold ("Berlaku").
 * `children` are the clauses a bill adds after its state. A law no longer in force has the
 * `GoneBanner` instead.
 */
export const StatusRow = (props: {
  label: string | null | undefined;
  children?: JSX.Element;
}) => (
  <p class={css(styles.row)}>
    <span class={css(styles.state)}>
      {props.label ?? "Status tidak diketahui"}
    </span>
    {props.children}
  </p>
);
