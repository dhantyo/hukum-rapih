import * as stylex from "@stylexjs/stylex";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@ui-sdk/solid/combobox";
import type { ListAnnouncement, ListItem } from "@ui-sdk/solid/combobox";
import { createSignal, For, Show } from "solid-js";
import CaretDown from "~icons/ph/caret-down";

import { isPresent } from "../lib/text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const SELECTED = ":is([data-selected])";
const ALL = "semua";

const styles = stylex.create({
  trigger: {
    borderColor: {
      default: color.lineStrong,
      ":is([data-narrowed])": color.text,
      ":hover": color.text,
    },
    gap: space.s2,
    paddingInline: { default: space.s4, [media.phone]: space.s3 },
    justifyContent: "space-between",
    minInlineSize: { default: "10rem", [media.phone]: "7.5rem" },
    whiteSpace: "nowrap",
  },
  content: {
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    flexDirection: "column",
    fontSize: size.sm,
    marginBlockStart: space.s1,
    maxBlockSize: "min(var(--available-height), 28rem)",
    zIndex: 20,
  },
  wide: { inlineSize: `min(26rem, calc(100vw - ${space.s6}))` },
  narrow: { inlineSize: "14rem" },
  search: { margin: space.s2, flexShrink: 0 },
  list: { paddingBlockEnd: space.s2, overflowY: "auto" },
  item: {
    paddingBlock: space.s2,
    paddingInline: space.s3,
    backgroundColor: {
      default: null,
      ":is([data-highlighted])": color.backgroundSubtle,
    },
    borderInlineStartColor: { [SELECTED]: color.text, default: "transparent" },
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: space.hairline,
    cursor: "pointer",
    fontWeight: { [SELECTED]: 600, default: 400 },
  },
  name: {
    gap: space.s3,
    display: "flex",
    justifyContent: "space-between",
  },
  muted: { color: color.textMuted, fontWeight: 400 },
  heading: { display: "block" },
  empty: {
    paddingBlock: { default: null, ":not(:empty)": space.s2 },
    paddingInline: space.s3,
    color: color.warn,
  },
});

/** One choice of a `LevelPicker`: a BAB with its heading and its range of pasal, or a pasal. */
export interface LevelOption {
  value: string;
  name: string;
  heading?: string;
  range?: string;
}

const typedText = (option: LevelOption) =>
  [option.name, option.heading].filter(isPresent).join(" ");

/**
 * One level of the text to narrow to, on a button that says what is chosen: a list to pick from or to
 * search by typing (a touch does not focus the search, which would bring up a phone's keyboard over
 * the list). Its first choice, `all`, takes the narrowing off (`onPick` gets `undefined`).
 */
export const LevelPicker = (props: {
  label: string;
  all: string;
  /** What to type: "Cari BAB atau judulnya". */
  hint: string;
  empty: string;
  options: readonly LevelOption[];
  /** The chosen option's `value`. */
  chosen?: string;
  /** Whether an option's text answers what was typed; without it, any text that holds it. */
  matches?: (text: string, typed: string) => boolean;
  onPick: (value: string | undefined) => void;
}) => {
  const [trigger, setTrigger] = createSignal<HTMLButtonElement | null>(null);
  const [query, setQuery] = createSignal("");
  let search: HTMLInputElement | undefined;
  let touched = false;

  const current = () =>
    props.options.find((option) => option.value === props.chosen);

  const answers = (item: ListItem, typed: string) => {
    if (typed.trim() === "") {
      return true;
    }

    if (item.label === props.all) {
      return false;
    }

    return (
      props.matches?.(item.label, typed) ??
      item.label.toLowerCase().includes(typed.trim().toLowerCase())
    );
  };

  const announce = (change: ListAnnouncement) => {
    if (change.type !== "results") {
      return null;
    }

    return change.count === 0 ? props.empty : `${change.count} pilihan`;
  };

  return (
    <Combobox
      filter={answers}
      autoHighlight="always"
      value={current()?.value ?? ALL}
      query={query()}
      onQueryChange={(next, details) => {
        if (details.reason === "imperative") {
          details.cancel();
        } else {
          setQuery(next);
        }
      }}
      onOpenChange={(open, details) => {
        if (open) {
          setQuery("");
          touched = details.source === "touch";
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          trigger()?.focus({ preventScroll: true });
        } else if (!touched) {
          search?.focus({ preventScroll: true });
        }
      }}
      onValueChange={(next) => {
        if (next !== null && next !== (current()?.value ?? ALL)) {
          props.onPick(next === ALL ? undefined : next);
        }
      }}
      announcement={announce}
    >
      <ComboboxTrigger
        ref={(element: HTMLButtonElement) => {
          setTrigger(element);
        }}
        class={css(button.base, styles.trigger)}
        aria-label={`${props.label}: ${current()?.name ?? props.all}`}
        data-narrowed={current() === undefined ? undefined : ""}
      >
        {current()?.name ?? props.all}
        <CaretDown width="14" height="14" aria-hidden="true" />
      </ComboboxTrigger>
      <ComboboxContent
        class={css(
          styles.content,
          props.options.some((option) => isPresent(option.heading))
            ? styles.wide
            : styles.narrow
        )}
        anchor={trigger()}
        align="start"
      >
        <ComboboxInput
          class={css(field.base, styles.search)}
          ref={(element: HTMLInputElement) => {
            search = element;
          }}
          autocomplete="off"
          aria-label={props.hint}
          placeholder={props.hint}
        />
        <ComboboxEmpty class={css(styles.empty)}>{props.empty}</ComboboxEmpty>
        <ComboboxList class={css(styles.list)}>
          <ComboboxItem class={css(styles.item)} value={ALL} label={props.all}>
            {props.all}
          </ComboboxItem>
          <For each={props.options}>
            {(option) => (
              <ComboboxItem
                class={css(styles.item)}
                value={option.value}
                label={typedText(option)}
              >
                <span class={css(styles.name)}>
                  <span>{option.name}</span>
                  <Show when={option.range}>
                    <span class={css(styles.muted)}>{option.range}</span>
                  </Show>
                </span>
                <Show when={option.heading}>
                  <span class={css(styles.heading)}>{option.heading}</span>
                </Show>
              </ComboboxItem>
            )}
          </For>
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
