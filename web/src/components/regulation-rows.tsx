import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import { groupByYear } from "../lib/regulations.ts";
import type { SiteJenis } from "../lib/schemas.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { lawFacts, LawRowFlag, LawRowItem, LawRowList } from "./law-row.tsx";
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
  year: {
    margin: 0,
    paddingBlock: `${space.s3} ${space.s2}`,
    backgroundColor: color.background,
    boxShadow: `0 1px ${color.lineStrong}`,
    fontSize: size.lg,
    position: "sticky",
    zIndex: 1,
    top: 0,
  },
  group: { paddingBlockEnd: space.s3 },
});

const isDraft = (item: RegulationRowItem) => item.jenis === "ruu";

const factsOf = (item: RegulationRowItem) =>
  isDraft(item)
    ? [item.stageText, item.date].filter(isPresent)
    : lawFacts(item);

const Status = (props: { item: RegulationRowItem }) => (
  <Show when={props.item.statusLabel} keyed>
    {(label) => (
      <Show
        when={isDraft(props.item)}
        fallback={
          <StatusLabel statusKey={props.item.statusKey ?? ""} label={label} />
        }
      >
        <LawRowFlag>{label}</LawRowFlag>
      </Show>
    )}
  </Show>
);

const Rows = (props: {
  items: readonly RegulationRowItem[];
  query: string;
}) => (
  <LawRowList>
    <For each={props.items}>
      {(item) => (
        <LawRowItem
          href={item.u}
          cite={<MatchedText text={item.cite} query={props.query} />}
          title={<MatchedText text={item.title} query={props.query} />}
          status={<Status item={item} />}
          short={
            isPresent(item.short) ? (
              <MatchedText text={item.short} query={props.query} />
            ) : null
          }
          facts={factsOf(item)}
        />
      )}
    </For>
  </LawRowList>
);

/** Laws and draft bills, newest first, under a heading for each year; the results of a search are ranked, so they stand in one list with the matches of `query` marked. */
export const RegulationRows = (props: {
  items: readonly RegulationRowItem[];
  query: string;
}) => (
  <Show
    when={props.query === ""}
    fallback={<Rows items={props.items} query={props.query} />}
  >
    <For each={groupByYear(props.items)}>
      {(group) => (
        <section class={css(styles.group)}>
          <h2 class={css(styles.year)}>{group.year || "Tanpa tahun"}</h2>
          <Rows items={group.items} query="" />
        </section>
      )}
    </For>
  </Show>
);
