import * as stylex from "@stylexjs/stylex";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/solid/select";
import { For, Show } from "solid-js";
import CaretDown from "~icons/ph/caret-down";
import Check from "~icons/ph/check";

import type { ColumnOption } from "../lib/version-pair.ts";
import { css } from "../styles/css.ts";
import { select } from "../styles/select.ts";
import { color, size } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  trigger: { fontWeight: 600, inlineSize: "100%", minInlineSize: 0 },
  name: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  reason: { color: color.textMuted, fontSize: size.sm },
});

/**
 * The heading of one column of a comparison: a picker of the versions it can show. A version the
 * column cannot show is listed disabled with its reason (decision 0057). `label` names the picker
 * for a screen reader; `onPick` gets the id of the version the reader chose.
 */
export const ColumnSelect = (props: {
  label: string;
  options: readonly ColumnOption[];
  value: string;
  onPick: (id: string) => void;
}) => (
  <Select
    items={props.options.map((option) => ({
      value: option.value,
      label: option.name,
      disabled: option.reason !== undefined,
    }))}
    value={props.value}
    onValueChange={(next) => {
      if (next !== null && next !== props.value) {
        props.onPick(next);
      }
    }}
  >
    <SelectTrigger
      aria-label={props.label}
      class={css(select.trigger, styles.trigger)}
    >
      <span class={css(styles.name)}>
        <SelectValue />
      </span>
      <CaretDown width="14" height="14" aria-hidden="true" />
    </SelectTrigger>
    <SelectContent class={css(select.content)}>
      <SelectList class={css(select.list)}>
        <For each={props.options}>
          {(option) => (
            <SelectItem
              value={option.value}
              label={option.name}
              disabled={option.reason !== undefined}
              class={css(select.item)}
            >
              <span>
                {option.name}
                <Show when={option.reason}>
                  {(reason) => (
                    <span class={css(styles.reason)}>{` — ${reason()}`}</span>
                  )}
                </Show>
              </span>
              <SelectItemIndicator>
                <Check width="14" height="14" aria-hidden="true" />
              </SelectItemIndicator>
            </SelectItem>
          )}
        </For>
      </SelectList>
    </SelectContent>
  </Select>
);
