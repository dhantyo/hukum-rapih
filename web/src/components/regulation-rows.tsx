import { For, Show } from "solid-js";

import type { SiteJenis } from "../lib/schemas.ts";
import { isPresent } from "../lib/text.ts";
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

/** Laws and draft bills in the order given, with what was looked for in the number and in the title marked. */
export const RegulationRows = (props: {
  items: readonly RegulationRowItem[];
  marks: { cite: string; title: string };
}) => (
  <LawRowList>
    <For each={props.items}>
      {(item) => (
        <LawRowItem
          href={item.u}
          cite={<MatchedText text={item.cite} query={props.marks.cite} />}
          title={
            <MatchedText text={item.title} query={props.marks.title} inLink />
          }
          status={<Status item={item} />}
          short={
            isPresent(item.short) ? (
              <MatchedText text={item.short} query={props.marks.title} />
            ) : null
          }
          facts={factsOf(item)}
        />
      )}
    </For>
  </LawRowList>
);
