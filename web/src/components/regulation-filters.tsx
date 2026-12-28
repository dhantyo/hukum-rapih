import * as stylex from "@stylexjs/stylex";
import { SelectEmpty, SelectInput } from "@ui-sdk/solid/select";
import { createEffect, For, Show } from "solid-js";

import { centreCurrent } from "../lib/centre-current.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { stickyLinks } from "../styles/sticky-links.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { FilterSelect } from "./filter-select.tsx";
import type { FilterOption } from "./filter-select.tsx";

const styles = stylex.create({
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
    inlineSize: { default: "auto", [media.phone]: "100%" },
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
    display: "inline-flex",
    fontSize: size.sm,
    minBlockSize: { default: space.s6, [media.phone]: size.tap },
  },
});

/** The kinds of law in a row of links, "Semua" first, which stays under the header while the page scrolls. */
export const JenisLinks = (props: {
  options: readonly FilterOption[];
  selected: string;
  /** Left out while the catalog loads and during a search, whose full-text results they would not count. */
  counts: ReadonlyMap<string, number> | undefined;
  getHref: (jenis: string) => string;
}) => {
  let row!: HTMLElement;

  createEffect(
    // WARNING: the counts widen the links when they arrive, so the row must find the chosen one again.
    () => ({ selected: props.selected, counts: props.counts }),
    () => {
      centreCurrent(row);
    }
  );

  return (
    <div class={css(stickyLinks.bar)}>
      <nav
        class={css(stickyLinks.row)}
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
                stickyLinks.link,
                option.value === props.selected && stickyLinks.current
              )}
              href={props.getHref(option.value)}
              aria-current={
                option.value === props.selected ? "true" : undefined
              }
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
    </div>
  );
};

/**
 * The pickers beside the page's title: tahun, and status when it has no column to stand over. ""
 * means no filter. "Hapus filter" shows while any filter is set, and keeps the words of a search.
 */
export const RegulationFilters = (props: {
  yearOptions: readonly FilterOption[];
  /** Left out while the status stands over its own column (`ColumnSearch`). */
  statusOptions: readonly FilterOption[] | undefined;
  tahun: string;
  status: string;
  hasFilter: boolean;
  resetHref: string;
  onChange: (next: { tahun: string; status: string }) => void;
}) => (
  <section class={css(styles.bar)} aria-label="Filter peraturan">
    <Show when={props.hasFilter}>
      <a class={css(linkStyles.base, styles.reset)} href={props.resetHref}>
        Hapus filter
      </a>
    </Show>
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
    <Show when={props.statusOptions}>
      {(options) => (
        <FilterSelect
          label="Status"
          allLabel="Semua status"
          options={options()}
          value={props.status}
          onPick={(status) => {
            props.onChange({ tahun: props.tahun, status });
          }}
        />
      )}
    </Show>
  </section>
);
