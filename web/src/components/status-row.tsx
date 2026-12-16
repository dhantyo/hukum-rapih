import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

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
  gone: { color: color.warn },
});

const GONE = new Set(["dicabut", "tidak_berlaku"]);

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
 * The one line under a document's title that says where it stands and nothing else: its state in
 * bold ("Berlaku", "Tidak berlaku") and, when it was repealed, the reason ("dicabut oleh UU
 * 8/2012", each law a link). `children` are the clauses a bill adds after its state.
 */
export const StatusRow = (props: {
  status: string | null | undefined;
  label: string | null | undefined;
  revokedBy?: { label: string; href?: string }[];
  children?: JSX.Element;
}) => {
  const gone = () => GONE.has(props.status ?? "");
  const reason = () => (gone() ? (props.revokedBy ?? []) : []);

  return (
    <p class={css(styles.row)}>
      <span class={css(styles.state, gone() && styles.gone)}>
        {props.label ?? "Status tidak diketahui"}
      </span>
      <Show when={reason().length > 0}>
        {" · dicabut oleh "}
        <Names items={reason()} />
      </Show>
      {props.children}
    </p>
  );
};
