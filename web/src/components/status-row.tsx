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
  state: { color: color.text, fontWeight: 700 },
  gone: { color: color.accent },
  tag: {
    color: color.textMuted,
    fontSize: size.xs,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
  },
});

const GONE = new Set(["dicabut", "tidak_berlaku"]);

/** The years a document changed in: of every version after the first that has a date, oldest first, each once. */
export const changeYears = (versions: { date: string | null }[]) => [
  ...new Set(
    versions
      .slice(1)
      .flatMap((version) =>
        version.date === null ? [] : [version.date.slice(0, 4)]
      )
  ),
];

/** Laws named in a line: "UU 1/2024", "UU 1/2024 dan UU 2/2025", each a link when it has one. */
export const Names = (props: { items: { label: string; href?: string }[] }) => (
  <For each={props.items}>
    {(item, index) => (
      <>
        {index() > 0 && (index() === props.items.length - 1 ? " dan " : ", ")}
        {isPresent(item.href) ? (
          <a class={linkClass} href={item.href}>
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
 * The one line under a document's title that says in plain words where it stands: its state in
 * bold ("Berlaku", "Dicabut oleh UU 1/2024"), then the years it changed and any `extra` facts.
 */
export const StatusRow = (props: {
  status: string | null | undefined;
  label: string | null | undefined;
  revokedBy?: { label: string; href?: string }[];
  changed: string[];
  generated?: boolean;
  children?: JSX.Element;
}) => {
  const gone = () => GONE.has(props.status ?? "");

  return (
    <p class={css(styles.row)}>
      <span class={css(styles.state, gone() && styles.gone)}>
        <Show
          when={gone() && (props.revokedBy?.length ?? 0) > 0}
          fallback={props.label ?? "Status tidak diketahui"}
        >
          Dicabut oleh <Names items={props.revokedBy ?? []} />
        </Show>
      </span>
      <Show when={props.changed.length > 0}>
        {" · diubah "}
        {props.changed.join(", ")}
      </Show>
      {props.children}
      <Show when={props.generated}>
        {" · "}
        <span class={css(styles.tag)}>disusun otomatis</span>
      </Show>
    </p>
  );
};
