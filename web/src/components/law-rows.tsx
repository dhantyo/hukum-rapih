import { For, Show } from "solid-js";

import type { LawRow } from "../server/records/listings.ts";
import { lawFacts, LawRowItem, LawRowList } from "./law-row.tsx";
import { StatusLabel } from "./status-label.tsx";

/** The laws of a topic, in the rows of the Peraturan list. */
export const LawRows = (props: { laws: LawRow[] }) => (
  <LawRowList>
    <For each={props.laws}>
      {(law) => (
        <LawRowItem
          href={law.u}
          cite={law.cite}
          title={law.title}
          short={law.short}
          facts={lawFacts(law)}
          status={
            <Show when={law.status} keyed>
              {(status) => (
                <StatusLabel statusKey={status.key} label={status.label} />
              )}
            </Show>
          }
        />
      )}
    </For>
  </LawRowList>
);
