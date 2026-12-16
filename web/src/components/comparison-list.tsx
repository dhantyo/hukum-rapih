import { useLocation, useNavigate } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createSignal, For, isPending, Show } from "solid-js";

import type { SpanEntry } from "../lib/compare-span.ts";
import { columnsHref } from "../lib/compare.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ComparedPasal } from "../lib/compared-pasal.ts";
import { SKIPPED_BOX, useSkippedSizes } from "../lib/fold-sizes.ts";
import { chosenPair, pairAfterPick } from "../lib/version-pair.ts";
import type { ColumnOption } from "../lib/version-pair.ts";
import { css } from "../styles/css.ts";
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
  title: { marginBlock: `0 ${space.s2}`, fontSize: size.base },
});

const changedRow = (entry: SpanEntry) =>
  entry.kind === "changed" ? entry.row : undefined;

const sameRun = (entry: SpanEntry) =>
  entry.kind === "same" ? entry.pasal : undefined;

const chapterOf = (entry: SpanEntry) =>
  entry.kind === "chapter" ? entry : undefined;

const ChangedRow = (props: { row: ComparedPasal }) => (
  <section
    id={`pasal-${props.row.key}`}
    {...{ [SKIPPED_BOX]: "" }}
    class={css(styles.row)}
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

const GridEntry = (props: { entry: SpanEntry; skipSame: boolean }) => (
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
      {(row) => <ChangedRow row={row()} />}
    </Show>
    <Show when={!props.skipSame && sameRun(props.entry)}>
      {(pasal) => <UnchangedRun pasal={pasal()} />}
    </Show>
  </>
);

const Grid = (props: {
  comparison: Comparison;
  options: readonly ColumnOption[];
  entries: SpanEntry[];
  busy: boolean;
  skipSame: boolean;
  onPick: (side: 0 | 1, id: string) => void;
}) => {
  useSkippedSizes({
    scheduleOn: () => [props.entries],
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
          {(entry) => <GridEntry entry={entry} skipSame={props.skipSame} />}
        </For>
      </ScrollRow>
    </>
  );
};

/**
 * Compare two versions, a pasal at a time, side by side. The reader picks each column's version in
 * its heading (decision 0057) and hides what did not change. The choice lives in the address
 * (`?v=a,b`), so a view can be shared. The browser builds the pasal from the published files, on a
 * visit to the address and on every change made on the page. What the list holds is the caller's:
 * `entries` is the whole list, built once, `summary` says in a line what it holds, and `hideable`
 * offers to hide the runs of unchanged pasal.
 */
export const ComparisonList = (props: {
  comparison: Comparison;
  options: readonly ColumnOption[];
  entries: SpanEntry[];
  summary: (entries: readonly SpanEntry[]) => string;
  hideable: boolean;
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const pending = () => isPending(() => props.comparison);
  const pair = () => chosenPair(props.comparison);

  const pick = (side: 0 | 1, id: string) => {
    const current = pair();

    if (current !== undefined) {
      const order = props.comparison.versions.map((version) => version.id);
      const next = pairAfterPick(order, current, side, id);

      navigate(`${location.pathname}${columnsHref([...next])}`, {
        replace: true,
        scroll: false,
      });
    }
  };

  const [onlyChangedOn, setOnlyChangedOn] = createSignal(true);

  return (
    <div
      class={css(onlyChanged)}
      data-cmp-only-on={props.hideable && onlyChangedOn() ? "" : undefined}
      aria-busy={pending() ? "true" : "false"}
    >
      <CompareBar
        ids={[...(pair() ?? [])]}
        href={columnsHref}
        summary={pair() === undefined ? "" : props.summary(props.entries)}
        onlyChanged={onlyChangedOn()}
        onOnlyChanged={
          props.hideable
            ? (next) => {
                setOnlyChangedOn(next);
              }
            : undefined
        }
      />
      <ComparisonFailure comparison={props.comparison} />
      <Show when={props.comparison.unknown}>
        <output>Versi yang diminta tidak dikenal.</output>
      </Show>
      <Show when={pair() !== undefined}>
        <Grid
          comparison={props.comparison}
          options={props.options}
          entries={props.entries}
          busy={pending()}
          skipSame={props.hideable && onlyChangedOn()}
          onPick={pick}
        />
      </Show>
    </div>
  );
};
