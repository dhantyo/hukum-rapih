import { useLocation, useNavigate } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { Input, InputClear, InputGroup } from "@ui-sdk/solid/input";
import { createSignal, For, isPending, Show, useContext } from "solid-js";
import X from "~icons/ph/x";

import { rowIsNamed } from "../lib/compare-span.ts";
import type { SpanEntry } from "../lib/compare-span.ts";
import { columnsHref } from "../lib/compare.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ComparedPasal } from "../lib/compared-pasal.ts";
import { SKIPPED_BOX, useSkippedSizes } from "../lib/fold-sizes.ts";
import { PasalFilterContext } from "../lib/pasal-filter.ts";
import { chosenPair, pairAfterPick } from "../lib/version-pair.ts";
import type { ColumnOption } from "../lib/version-pair.ts";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { pairColumns } from "../styles/pair-columns.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { ColumnSelect } from "./column-select.tsx";
import { CompareBar } from "./compare-bar.tsx";
import { ChapterDivider, isLabelled, PasalBlock } from "./compare-block.tsx";
import { ComparisonFailure } from "./comparison-failure.tsx";
import { MissingAmendments } from "./merged-notes.tsx";
import { ScrollRow } from "./scroll-row.tsx";
import { UnchangedRun } from "./unchanged-run.tsx";

const styles = stylex.create({
  find: {
    gap: space.s2,
    alignItems: "center",
    display: "flex",
  },
  findGroup: { position: "relative" },
  findInput: {
    appearance: "none",
    inlineSize: "11rem",
    paddingInlineEnd: size.tap,
    "::-webkit-search-cancel-button": { display: "none" },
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
    containIntrinsicSize: "none auto 12rem",
    paddingBlock: space.s3,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    contentVisibility: "auto",
  },
  out: { display: "none" },
  title: { marginBlock: `0 ${space.s2}`, fontSize: size.base },
});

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
        class={css(field.base, styles.findInput)}
        value={props.value}
        onValueChange={(text) => {
          props.onValueChange(text);
        }}
      />
      <InputClear aria-label="Hapus filter pasal" class={css(styles.findClear)}>
        <X width="14" height="14" aria-hidden="true" />
      </InputClear>
    </InputGroup>
  </label>
);

const changedRow = (entry: SpanEntry) =>
  entry.kind === "changed" ? entry.row : undefined;

const sameRun = (entry: SpanEntry) =>
  entry.kind === "same" ? entry.pasal : undefined;

const chapterOf = (entry: SpanEntry) =>
  entry.kind === "chapter" ? entry : undefined;

const ChangedRow = (props: { row: ComparedPasal; pasal: string }) => (
  <section
    id={`pasal-${props.row.key}`}
    {...{ [SKIPPED_BOX]: "" }}
    class={css(styles.row, !rowIsNamed(props.row, props.pasal) && styles.out)}
    aria-label={props.row.label ?? `Pasal ${props.row.num}`}
  >
    <Show when={!isLabelled(props.row)}>
      <h3 class={css(styles.title)} aria-hidden="true">
        Pasal {props.row.num}
      </h3>
    </Show>
    <PasalBlock row={props.row} />
  </section>
);

const GridEntry = (props: { entry: SpanEntry; pasal: string }) => (
  <>
    <Show when={chapterOf(props.entry)}>
      {(chapter) => (
        <ChapterDivider
          id={chapter().id}
          title={chapter().title}
          heading={chapter().heading}
          quiet={chapter().quiet}
        />
      )}
    </Show>
    <Show when={changedRow(props.entry)}>
      {(row) => <ChangedRow row={row()} pasal={props.pasal} />}
    </Show>
    <Show when={sameRun(props.entry)}>
      {(pasal) => <UnchangedRun pasal={pasal()} named={props.pasal} />}
    </Show>
  </>
);

const Grid = (props: {
  comparison: Comparison;
  options: readonly ColumnOption[];
  entries: SpanEntry[];
  pasal: string;
  busy: boolean;
  onPick: (side: 0 | 1, id: string) => void;
}) => {
  useSkippedSizes({
    scheduleOn: () => [props.entries, { pasal: props.pasal }],
  });

  const chosen = () => props.comparison.chosen;

  return (
    <>
      <Show when={props.comparison.gap > 0}>
        <MissingAmendments count={props.comparison.gap} />
      </Show>
      <ScrollRow
        class={css(styles.grid, props.busy && styles.busy)}
        label="Pasal tiap versi, satu kolom tiap versi"
        minWidth={pairColumns.width}
        head={() => (
          <div class={css(styles.head)}>
            <ColumnSelect
              label="Versi di kolom kiri"
              options={props.options}
              value={chosen()[0] ?? ""}
              onPick={(id) => {
                props.onPick(0, id);
              }}
            />
            <ColumnSelect
              label="Versi di kolom kanan"
              options={props.options}
              value={chosen()[1] ?? ""}
              onPick={(id) => {
                props.onPick(1, id);
              }}
            />
          </div>
        )}
      >
        <For each={props.entries}>
          {(entry) => <GridEntry entry={entry} pasal={props.pasal} />}
        </For>
      </ScrollRow>
    </>
  );
};

/**
 * Compare two versions, a pasal at a time, side by side. The reader picks each column's version in
 * its heading (decision 0057), narrows the rows to one pasal and hides what did not change. The
 * choice lives in the address (`?v=a,b&pasal=5`), so a view can be shared. The browser builds the
 * pasal from the published files, on a visit to the address and on every change made on the page.
 * What the list holds is the caller's: `entries` is the whole list, built once (a filter by pasal
 * hides rows of it, it never builds another), `summary` says in a line what the filter leaves, and
 * `hideable` offers to hide the runs of unchanged pasal.
 */
export const ComparisonList = (props: {
  comparison: Comparison;
  options: readonly ColumnOption[];
  entries: SpanEntry[];
  summary: (entries: readonly SpanEntry[], pasal: string) => string;
  hideable: boolean;
}) => {
  const filter = useContext(PasalFilterContext);
  const location = useLocation();
  const navigate = useNavigate();
  const pasal = () => filter.pasal();
  const pending = () => isPending(() => props.comparison);
  const pair = () => chosenPair(props.comparison);

  const pick = (side: 0 | 1, id: string) => {
    const current = pair();

    if (current !== undefined) {
      const order = props.comparison.versions.map((version) => version.id);
      const next = pairAfterPick(order, current, side, id);

      navigate(`${location.pathname}${columnsHref([...next], pasal())}`, {
        replace: true,
        scroll: false,
      });
    }
  };

  const [onlyChangedOn, setOnlyChangedOn] = createSignal(true);

  return (
    <div
      class={css(onlyChanged)}
      data-cmp-only-on={
        props.hideable && onlyChangedOn() && pasal() === "" ? "" : undefined
      }
      data-cmp-narrowed={pasal() === "" ? undefined : ""}
      aria-busy={pending() ? "true" : "false"}
    >
      <CompareBar
        ids={[...(pair() ?? [])]}
        href={(next) => columnsHref(next, pasal())}
        summary={
          pair() === undefined ? "" : props.summary(props.entries, pasal())
        }
        onlyChanged={onlyChangedOn()}
        onOnlyChanged={
          props.hideable
            ? (next) => {
                setOnlyChangedOn(next);
              }
            : undefined
        }
      >
        <PasalFilter
          value={filter.typed()}
          onValueChange={(text) => {
            filter.type(text);
          }}
        />
      </CompareBar>
      <ComparisonFailure comparison={props.comparison} />
      <Show when={props.comparison.unknown}>
        <output>Versi yang diminta tidak dikenal.</output>
      </Show>
      <Show when={pair() !== undefined}>
        <Grid
          comparison={props.comparison}
          options={props.options}
          entries={props.entries}
          pasal={pasal()}
          busy={pending()}
          onPick={pick}
        />
      </Show>
    </div>
  );
};
