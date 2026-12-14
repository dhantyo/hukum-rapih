import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { Input, InputClear, InputGroup } from "@ui-sdk/solid/input";
import { createMemo, createSignal, For, isPending, Show } from "solid-js";
import * as v from "valibot";

import type { SpanEntry } from "../lib/compare-span.ts";
import { columnsHref } from "../lib/compare.ts";
import type { Comparison } from "../lib/compare.ts";
import { compareSearch } from "../lib/schemas.ts";
import { button } from "../styles/button.ts";
import { slidingColumn } from "../styles/column-slide.ts";
import { css } from "../styles/css.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { pairColumns } from "../styles/pair-columns.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { versionName } from "./collection-version-picker.tsx";
import { CompareBar } from "./compare-bar.tsx";
import { ChapterDivider, isLabelled, PasalBlock } from "./compare-block.tsx";
import { ComparisonFailure } from "./comparison-failure.tsx";
import { ScrollRow } from "./scroll-row.tsx";
import { UnchangedRun } from "./unchanged-run.tsx";

const LEADING_PASAL = /^PASAL\s*/u;

const styles = stylex.create({
  muted: { color: color.textMuted },
  tools: {
    gap: `${space.s2} ${space.s4}`,
    marginBlock: space.s3,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
    justifyContent: "space-between",
  },
  presets: {
    margin: 0,
    gap: space.s2,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  find: {
    gap: space.s2,
    alignItems: "center",
    display: "flex",
  },
  findGroup: { position: "relative" },
  findInput: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s1,
    appearance: "none",
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    inlineSize: "11rem",
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 1 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
    paddingInlineEnd: size.tap,
    paddingInlineStart: space.s2,
    "::-webkit-search-cancel-button": { display: "none" },
    "::placeholder": { color: color.textMuted },
  },
  findClear: {
    padding: 0,
    borderWidth: 0,
    insetBlock: 0,
    alignItems: "center",
    backgroundColor: "transparent",
    color: color.accent,
    cursor: "pointer",
    display: "flex",
    inlineSize: size.tap,
    insetInlineEnd: 0,
    justifyContent: "center",
    position: "absolute",
  },
  note: {
    padding: `${space.s2} ${space.s3}`,
    borderColor: color.warn,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    fontSize: size.sm,
    maxInlineSize: size.measure,
  },
  grid: { transition: "opacity 0.15s ease" },
  busy: { opacity: 0.6 },
  head: {
    paddingBlock: space.s2,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 2,
    columnGap: pairColumns.gap,
    display: "grid",
    fontSize: size.sm,
    gridTemplateColumns: pairColumns.grid,
  },
  row: {
    containIntrinsicSize: "auto 12rem",
    paddingBlock: space.s3,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    contentVisibility: "auto",
  },
  title: { marginBlock: `0 ${space.s2}`, fontSize: size.base },
});

const normalized = (text: string) =>
  text.trim().toUpperCase().replace(LEADING_PASAL, "");

const remember = (text: string) => {
  const url = new URL(window.location.href);

  if (normalized(text) === "") {
    url.searchParams.delete("pasal");
  } else {
    url.searchParams.set("pasal", normalized(text));
  }

  window.history.replaceState(window.history.state, "", url);
};

/** A quick choice of the two versions: its words and the ids it opens. */
interface Preset {
  label: string;
  ids: string[];
}

const Presets = (props: { presets: Preset[]; pasal: string }) => (
  <Show when={props.presets.length > 0}>
    <p class={css(styles.presets)}>
      <span class={css(styles.muted)}>Cepat:</span>
      <For each={props.presets}>
        {(preset) => (
          <a
            class={css(button.base)}
            href={columnsHref(preset.ids, props.pasal)}
          >
            {preset.label}
          </a>
        )}
      </For>
    </p>
  </Show>
);

const PasalFilter = (props: {
  value: string;
  onValueChange: (text: string) => void;
}) => (
  <label class={css(styles.find)}>
    Pasal
    <InputGroup class={css(styles.findGroup)}>
      <Input
        type="search"
        placeholder="mis. 5 atau 17A"
        autocomplete="off"
        class={css(styles.findInput)}
        value={props.value}
        onValueChange={(text) => {
          props.onValueChange(text);
        }}
      />
      <InputClear aria-label="Hapus filter pasal" class={css(styles.findClear)}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </InputClear>
    </InputGroup>
  </label>
);

const changedRow = (entry: SpanEntry) =>
  entry.kind === "changed" ? entry.row : undefined;

const sameRun = (entry: SpanEntry) =>
  entry.kind === "same" ? entry.pasal : undefined;

const chapterTitle = (entry: SpanEntry) =>
  entry.kind === "chapter" ? entry.title : undefined;

const GridEntry = (props: { entry: SpanEntry }) => (
  <>
    <Show when={chapterTitle(props.entry)}>
      {(title) => <ChapterDivider title={title()} />}
    </Show>
    <Show when={changedRow(props.entry)}>
      {(row) => (
        <section
          id={`pasal-${row().key}`}
          class={css(styles.row)}
          aria-label={row().label ?? `Pasal ${row().num}`}
        >
          <Show when={!isLabelled(row())}>
            <h3 class={css(styles.title)} aria-hidden="true">
              Pasal {row().num}
            </h3>
          </Show>
          <PasalBlock row={row()} fits={false} />
        </section>
      )}
    </Show>
    <Show when={sameRun(props.entry)}>
      {(pasal) => <UnchangedRun pasal={pasal()} />}
    </Show>
  </>
);

const Grid = (props: {
  comparison: Comparison;
  entries: SpanEntry[];
  busy: boolean;
}) => {
  const columns = () =>
    props.comparison.chosen.flatMap(
      (id) => props.comparison.versions.find((entry) => entry.id === id) ?? []
    );

  return (
    <>
      <Show when={props.comparison.gap > 0}>
        <p class={css(styles.note)}>
          Ada {props.comparison.gap} perubahan di antara versi-versi ini yang
          belum tercatat (biasanya melalui UU Cipta Kerja); pasal yang diubah
          olehnya tidak tampak di sini.
        </p>
      </Show>
      <ScrollRow
        class={css(styles.grid, props.busy && styles.busy)}
        label="Pasal tiap versi, satu kolom tiap versi"
        minWidth={pairColumns.width}
        head={() => (
          <div class={css(styles.head)}>
            <strong class={css(slidingColumn(0))} data-cmp-column={0}>
              {versionName(columns()[0])}
            </strong>
            <strong class={css(slidingColumn(1))} data-cmp-column={1}>
              {versionName(columns()[1])}
            </strong>
          </div>
        )}
      >
        <For each={props.entries}>{(entry) => <GridEntry entry={entry} />}</For>
      </ScrollRow>
    </>
  );
};

/**
 * Compare two versions, a pasal at a time, side by side. The reader changes the versions in the
 * shared bar, takes a quick choice and narrows the rows to one pasal. The choice lives in the
 * address (`?v=a,b&pasal=5`), so a view can be shared and every control is a link or a handler.
 * The browser builds the pasal from the published files, on a visit to the address and on every
 * change made on the page. What the list holds is the caller's: `entries` lists the stops for a
 * pasal filter, `summary` says in a line what they come to, and `hideable` offers to hide the
 * runs of unchanged pasal.
 */
export const ComparisonList = (props: {
  comparison: Comparison;
  onDemand?: boolean;
  entries: (pasal: string) => SpanEntry[];
  summary: (entries: SpanEntry[], pasal: string) => string;
  presets: Preset[];
  hideable: boolean;
}) => {
  const location = useLocation();

  const [typed, setTyped] = createSignal(
    () => v.parse(compareSearch, location.query).pasal ?? ""
  );

  const pasal = () => normalized(typed());
  const pending = () => isPending(() => props.comparison);
  const versions = () => props.comparison.versions;
  const first = () => versions()[0]?.id ?? "";
  const last = () => versions().at(-1)?.id ?? first();

  const ids = () =>
    props.comparison.chosen.length > 0
      ? props.comparison.chosen
      : [first(), last()];

  const entries = () => props.entries(pasal());

  const shown = createMemo(
    () => props.onDemand !== true || props.comparison.requested
  );

  const [onlyChangedOn, setOnlyChangedOn] = createSignal(() => {
    shown();

    return false;
  });

  return (
    <Show when={shown()}>
      <div
        class={css(onlyChanged)}
        data-cmp-only-on={props.hideable && onlyChangedOn() ? "" : undefined}
        aria-busy={pending() ? "true" : "false"}
      >
        <CompareBar
          versions={versions()}
          ids={ids()}
          href={(next) => columnsHref(next, pasal())}
          summary={
            props.comparison.chosen.length > 0
              ? props.summary(entries(), pasal())
              : ""
          }
          closable={props.onDemand}
          onlyChanged={onlyChangedOn()}
          onOnlyChanged={
            props.hideable
              ? (next) => {
                  setOnlyChangedOn(next);
                }
              : undefined
          }
        >
          <div class={css(styles.tools)}>
            <Presets presets={props.presets} pasal={pasal()} />
            <PasalFilter
              value={typed()}
              onValueChange={(text) => {
                setTyped(text);
                remember(text);
              }}
            />
          </div>
        </CompareBar>
        <ComparisonFailure comparison={props.comparison} />
        <Show when={props.comparison.unknown}>
          <output>Versi yang diminta tidak dikenal.</output>
        </Show>
        <Show when={props.comparison.chosen.length > 0}>
          <Grid
            comparison={props.comparison}
            entries={entries()}
            busy={pending()}
          />
        </Show>
      </div>
    </Show>
  );
};
