import * as stylex from "@stylexjs/stylex";
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/solid/select";
import { For, Show } from "solid-js";
import type { ParentProps } from "solid-js";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

export interface FilterOption {
  value: string;
  label: string;
}

const ALL = "all";

const styles = stylex.create({
  bar: {
    gap: space.s3,
    alignItems: "flex-end",
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    display: "flex",
    flexWrap: "wrap",
    paddingBlockEnd: space.s3,
  },
  field: {
    gap: space.s1,
    display: "flex",
    flexDirection: "column",
  },
  label: {
    color: color.textMuted,
    fontSize: size.xs,
    fontWeight: 600,
  },
  trigger: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s2,
    paddingBlock: space.s1,
    paddingInline: space.s2,
    alignItems: "center",
    backgroundColor: color.background,
    color: color.text,
    cursor: "pointer",
    display: "inline-flex",
    fontSize: size.base,
    justifyContent: "space-between",
    minBlockSize: { default: space.s6, [media.phone]: size.tap },
    minInlineSize: "9rem",
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
    textAlign: "start",
  },
  content: {
    padding: space.s1,
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    marginBlock: space.s1,
    backgroundColor: color.background,
    color: color.text,
    minInlineSize: "12rem",
  },
  search: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    paddingInline: space.s2,
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    fontSize: size.base,
    inlineSize: "100%",
    marginBlockEnd: space.s1,
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
  },
  empty: {
    paddingBlock: space.s1,
    paddingInline: space.s2,
    color: color.textMuted,
    fontSize: size.sm,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    maxBlockSize: "18rem",
    overflowY: "auto",
  },
  item: {
    borderRadius: size.radius,
    gap: space.s2,
    paddingBlock: space.s1,
    paddingInline: space.s2,
    alignItems: "center",
    backgroundColor: {
      default: null,
      ":is([data-highlighted])": color.backgroundSubtle,
    },
    cursor: "pointer",
    display: "flex",
    fontWeight: { default: 400, ":is([data-selected])": 600 },
    justifyContent: "space-between",
  },
  reset: {
    paddingInline: space.s1,
    alignItems: "center",
    display: "inline-flex",
    fontSize: size.sm,
    minBlockSize: { default: space.s6, [media.phone]: size.tap },
  },
});

const FilterSelect = (
  props: ParentProps<{
    label: string;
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
        <SelectLabel class={css(styles.label)}>{props.label}</SelectLabel>
        <SelectTrigger class={css(styles.trigger)}>
          <SelectValue />
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path
              d="m4 6 4 4 4-4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </SelectTrigger>
        <SelectContent class={css(styles.content)}>
          {props.children}
          <SelectList class={css(styles.list)}>
            <For each={items()}>
              {(option) => (
                <SelectItem value={option.value} class={css(styles.item)}>
                  {option.label}
                  <SelectItemIndicator>
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      aria-hidden="true"
                    >
                      <path
                        d="m3.5 8.5 3 3 6-6.5"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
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

/**
 * The filters of the Peraturan list: jenis, tahun and status. The values are controlled: "" means
 * no filter, and each change reports all three through `onChange`. "Atur ulang" shows while any
 * filter is set.
 */
export const RegulationFilters = (props: {
  jenisOptions: readonly FilterOption[];
  yearOptions: readonly FilterOption[];
  statusOptions: readonly FilterOption[];
  jenis: string;
  tahun: string;
  status: string;
  resetHref: string;
  onChange: (next: { jenis: string; tahun: string; status: string }) => void;
}) => {
  const hasFilter = () =>
    props.jenis !== "" || props.tahun !== "" || props.status !== "";

  return (
    <section class={css(styles.bar)} aria-label="Filter peraturan">
      <FilterSelect
        label="Jenis"
        allLabel="Semua jenis"
        options={props.jenisOptions}
        value={props.jenis}
        onPick={(jenis) => {
          props.onChange({ jenis, tahun: props.tahun, status: props.status });
        }}
      />
      <FilterSelect
        label="Tahun"
        allLabel="Semua tahun"
        options={props.yearOptions}
        value={props.tahun}
        onPick={(tahun) => {
          props.onChange({ jenis: props.jenis, tahun, status: props.status });
        }}
      >
        <SelectInput
          class={css(styles.search)}
          aria-label="Cari tahun"
          placeholder="Cari tahun…"
        />
        <SelectEmpty class={css(styles.empty)}>Tidak ada tahun.</SelectEmpty>
      </FilterSelect>
      <FilterSelect
        label="Status"
        allLabel="Semua status"
        options={props.statusOptions}
        value={props.status}
        onPick={(status) => {
          props.onChange({ jenis: props.jenis, tahun: props.tahun, status });
        }}
      />
      <Show when={hasFilter()}>
        <a class={css(linkStyles.base, styles.reset)} href={props.resetHref}>
          Atur ulang
        </a>
      </Show>
    </section>
  );
};
