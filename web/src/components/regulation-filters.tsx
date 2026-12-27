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
import { createEffect, For, Show } from "solid-js";
import type { ParentProps } from "solid-js";
import CaretDown from "~icons/ph/caret-down";
import Check from "~icons/ph/check";

import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { motion } from "../styles/motion.stylex.ts";
import { select } from "../styles/select.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

export interface FilterOption {
  value: string;
  label: string;
}

const ALL = "all";

const HEADER_AWAY = stylex.when.ancestor(":has(header[data-hidden])");

const styles = stylex.create({
  sticky: {
    transition: {
      default: `top ${motion.collapseDuration} ${motion.collapseEasing}`,
      [motion.reduced]: "none",
    },
    backgroundColor: color.background,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: { default: "none", [media.tablet]: "solid" },
    borderBlockEndWidth: 1,
    paddingBlockEnd: space.s3,
    position: { default: "static", [media.tall]: "sticky" },
    zIndex: 5,
    top: { [HEADER_AWAY]: 0, default: size.header },
  },
  kinds: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    columnGap: space.s5,
    display: "flex",
    position: "relative",
    scrollbarWidth: "thin",
    overflowX: "auto",
  },
  kind: {
    paddingBlock: space.s2,
    textDecoration: "none",
    alignItems: "baseline",
    borderBlockEndColor: { default: "transparent", ":hover": color.lineStrong },
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    boxSizing: "border-box",
    color: color.text,
    columnGap: space.s2,
    display: "inline-flex",
    flexShrink: 0,
    minBlockSize: size.tap,
    outlineOffset: { default: null, ":focus-visible": -3 },
    whiteSpace: "nowrap",
  },
  kindCurrent: {
    borderBlockEndColor: color.text,
    fontWeight: 600,
  },
  kindCount: {
    color: color.textMuted,
    fontSize: size.xs,
    fontWeight: 400,
  },
  bar: {
    gap: space.s3,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    marginBlockStart: space.s4,
  },
  field: { flexGrow: { default: 0, [media.phone]: 1 } },
  trigger: {
    inlineSize: { default: "10.5rem", [media.phone]: "100%" },
    minInlineSize: 0,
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
  reset: {
    alignItems: "center",
    color: color.text,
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
        <SelectLabel class={css(accessibility.visuallyHidden)}>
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

const JenisLinks = (props: {
  options: readonly FilterOption[];
  selected: string;
  counts: ReadonlyMap<string, number> | undefined;
  getHref: (jenis: string) => string;
}) => {
  let row!: HTMLElement;

  createEffect(
    // WARNING: the counts widen the links when they arrive, so the row must find the chosen one again.
    () => ({ selected: props.selected, counts: props.counts }),
    () => {
      const current = row.querySelector<HTMLElement>("[aria-current]");

      if (current !== null) {
        row.scrollLeft =
          current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
      }
    }
  );

  return (
    <nav
      class={css(styles.kinds)}
      aria-label="Jenis peraturan"
      ref={(element: HTMLElement) => {
        row = element;
      }}
    >
      <For each={[{ value: "", label: "Semua" }, ...props.options]}>
        {(option) => (
          <a
            class={css(
              linkStyles.base,
              styles.kind,
              option.value === props.selected && styles.kindCurrent
            )}
            href={props.getHref(option.value)}
            aria-current={option.value === props.selected ? "true" : undefined}
          >
            {option.label}
            <Show when={props.counts}>
              {(counts) => (
                <span class={css(styles.kindCount)}>
                  {(counts().get(option.value) ?? 0).toLocaleString("id-ID")}
                </span>
              )}
            </Show>
          </a>
        )}
      </For>
    </nav>
  );
};

/**
 * The filters of the Peraturan list: the kinds of law in a row of links, then tahun and status.
 * "" means no filter. `children` stands at the end of the second line: how many laws are listed.
 * "Hapus filter" shows while any filter is set, and keeps the words of a search.
 */
export const RegulationFilters = (
  props: ParentProps<{
    jenisOptions: readonly FilterOption[];
    yearOptions: readonly FilterOption[];
    statusOptions: readonly FilterOption[];
    /** Left out while the catalog loads and during a search, whose full-text results they would not count. */
    jenisCounts: ReadonlyMap<string, number> | undefined;
    jenis: string;
    tahun: string;
    status: string;
    resetHref: string;
    getJenisHref: (jenis: string) => string;
    onChange: (next: { tahun: string; status: string }) => void;
  }>
) => {
  const hasFilter = () =>
    props.jenis !== "" || props.tahun !== "" || props.status !== "";

  return (
    <section class={css(styles.sticky)} aria-label="Filter peraturan">
      <JenisLinks
        options={props.jenisOptions}
        selected={props.jenis}
        counts={props.jenisCounts}
        getHref={props.getJenisHref}
      />
      <div class={css(styles.bar)}>
        <FilterSelect
          label="Tahun"
          allLabel="Semua tahun"
          options={props.yearOptions}
          value={props.tahun}
          onPick={(tahun) => {
            props.onChange({ tahun, status: props.status });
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
            props.onChange({ tahun: props.tahun, status });
          }}
        />
        <Show when={hasFilter()}>
          <a class={css(linkStyles.base, styles.reset)} href={props.resetHref}>
            Hapus filter
          </a>
        </Show>
        {props.children}
      </div>
    </section>
  );
};
