import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { SiteJenis } from "../lib/schemas.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { MatchedText } from "./marked-text.tsx";
import { StatusLabel } from "./status-label.tsx";

export interface RegulationRowItem {
  u: string;
  jenis: SiteJenis | "ruu";
  title: string;
  short: string | null;
  cite: string;
  year: number;
  statusKey: string | null;
  statusLabel: string | null;
  date: string | null;
  stageText: string | null;
  changed: number;
  amends: readonly string[];
  hasText: boolean;
}

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderBlockStartColor: color.lineStrong,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
  },
  row: {
    paddingBlock: space.s3,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  title: {
    textDecoration: { default: "none", ":hover": "underline" },
    fontWeight: 600,
  },
  meta: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s1,
  },
  flag: { color: color.text, fontWeight: 600 },
});

const DraftMeta = (props: { item: RegulationRowItem }) => (
  <>
    RUU
    <Show when={isPresent(props.item.stageText)}>
      {" · "}
      {props.item.stageText}
    </Show>
    <Show when={isPresent(props.item.date)}>
      {" · "}
      {props.item.date}
    </Show>
    {" · "}
    <span class={css(styles.flag)}>Sedang dibahas</span>
  </>
);

const LawMeta = (props: { item: RegulationRowItem; query: string }) => (
  <>
    <Show when={isPresent(props.item.short)}>
      <strong>
        <MatchedText text={props.item.short ?? ""} query={props.query} />
      </strong>
      {" · "}
    </Show>
    <MatchedText text={props.item.cite} query={props.query} />
    <Show when={isPresent(props.item.date)}>
      {" · ditetapkan "}
      {props.item.date}
    </Show>
    <Show when={isPresent(props.item.statusLabel)}>
      {" · "}
      <StatusLabel
        statusKey={props.item.statusKey ?? ""}
        label={props.item.statusLabel ?? ""}
      />
    </Show>
    <Show when={props.item.amends.length > 0}>
      {" · mengubah "}
      {props.item.amends.join(", ")}
    </Show>
    <Show when={!props.item.hasText}>{" · belum ada teks"}</Show>
  </>
);

/** Laws and draft bills as rows, not cards: the title as printed, then one line of meta, with the matches of `query` marked. */
export const RegulationRows = (props: {
  items: readonly RegulationRowItem[];
  query: string;
}) => (
  <ul class={css(styles.list)}>
    <For each={props.items}>
      {(item) => (
        <li class={css(styles.row)}>
          <a class={css(linkStyles.base, styles.title)} href={item.u}>
            <MatchedText text={item.title} query={props.query} />
          </a>
          <div class={css(styles.meta)}>
            <Show
              when={item.jenis === "ruu"}
              fallback={<LawMeta item={item} query={props.query} />}
            >
              <DraftMeta item={item} />
            </Show>
          </div>
        </li>
      )}
    </For>
  </ul>
);
