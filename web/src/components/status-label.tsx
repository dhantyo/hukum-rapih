import { Show } from "solid-js";
import Prohibit from "~icons/ph/prohibit";

import { isGone } from "../lib/labels.ts";
import { Badge } from "./badge.tsx";

/** The status of a law in a list: plain words when it is in force, the red badge when it is not (decision 0094). */
export const StatusLabel = (props: { statusKey: string; label: string }) => (
  <Show when={isGone(props.statusKey)} fallback={props.label}>
    <Badge tone={props.statusKey}>
      <Prohibit width="12" height="12" aria-hidden="true" />
      {props.label}
    </Badge>
  </Show>
);
