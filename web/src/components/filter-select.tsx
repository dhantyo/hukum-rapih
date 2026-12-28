import * as stylex from "@stylexjs/stylex";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/solid/select";
import { For } from "solid-js";
import type { ParentProps } from "solid-js";
import CaretDown from "~icons/ph/caret-down";
import Check from "~icons/ph/check";

import { css } from "../styles/css.ts";
import { select } from "../styles/select.ts";
import { media } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

export interface FilterOption {
  value: string;
  label: string;
}

const ALL = "all";

const styles = stylex.create({
  field: { flexGrow: { default: 0, [media.phone]: 1 } },
  trigger: {
    inlineSize: { default: "10.5rem", [media.phone]: "100%" },
    minInlineSize: 0,
  },
});

/** A picker for one filter, whose first choice, `allLabel`, clears it. "" is no filter. `children` stand above the choices. */
export const FilterSelect = (
  props: ParentProps<{
    label: string;
    /** The look of a label in sight; without it only a screen reader has the label. */
    labelClass?: string;
    allLabel: string;
    options: readonly FilterOption[];
    value: string;
    onPick: (value: string) => void;
  }>
) => {
  const items = () => [{ value: ALL, label: props.allLabel }, ...props.options];

  const selected = () => (props.value === "" ? ALL : props.value);

  return (
    <div class={css(styles.field)}>
      <Select
        items={items()}
        value={selected()}
        onValueChange={(next) => {
          if (next !== null && next !== selected()) {
            props.onPick(next === ALL ? "" : next);
          }
        }}
      >
        <SelectLabel
          class={props.labelClass ?? css(accessibility.visuallyHidden)}
        >
          {props.label}
        </SelectLabel>
        <SelectTrigger class={css(select.trigger, styles.trigger)}>
          <SelectValue />
          <CaretDown width="14" height="14" aria-hidden="true" />
        </SelectTrigger>
        <SelectContent class={css(select.content)}>
          {props.children}
          <SelectList class={css(select.list)}>
            <For each={items()}>
              {(option) => (
                <SelectItem value={option.value} class={css(select.item)}>
                  {option.label}
                  <SelectItemIndicator>
                    <Check width="14" height="14" aria-hidden="true" />
                  </SelectItemIndicator>
                </SelectItem>
              )}
            </For>
          </SelectList>
        </SelectContent>
      </Select>
    </div>
  );
};
