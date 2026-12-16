import { createMemo } from "solid-js";

import type { Change } from "../lib/change.ts";
import { draftSpanEntries, hasUnchanged } from "../lib/compare-span.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ColumnOption } from "../lib/version-pair.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { ComparisonList } from "./comparison-list.tsx";

const countOf = (rows: Comparison["rows"], status: Change) =>
  rows.filter((row) => row.status === status).length;

const totalsOf = (rows: Comparison["rows"]) => {
  const renumbered = rows.filter((row) => row.renumbered === true).length;

  return [
    `${countOf(rows, "mod")} pasal berubah`,
    `${countOf(rows, "ins")} baru`,
    `${countOf(rows, "del")} dihapus`,
    `${countOf(rows, "same")} tidak berubah`,
    ...(renumbered > 0 ? [`${renumbered} berganti nomor`] : []),
  ].join(" · ");
};

const summaryOf = (comparison: Comparison) =>
  new Set(comparison.chosen).size < 2
    ? "Dua versi yang sama."
    : totalsOf(comparison.rows);

/**
 * Two documents of a bill, every pasal of both paired by content: the rows that changed (or only
 * their number), and the runs of pasal that did not, once `text` (the newer document's) is read.
 */
export const DraftCompare = (props: {
  comparison: Comparison;
  options: ColumnOption[];
  text?: ReaderText;
}) => {
  const entries = createMemo(() =>
    draftSpanEntries(props.comparison.rows, props.text)
  );

  return (
    <ComparisonList
      comparison={props.comparison}
      options={props.options}
      entries={entries()}
      summary={() => summaryOf(props.comparison)}
      hideable={hasUnchanged(props.comparison.rows)}
    />
  );
};
