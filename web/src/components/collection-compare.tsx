import { createMemo } from "solid-js";

import { spanEntries } from "../lib/compare-span.ts";
import type { LawChapter, SpanEntry } from "../lib/compare-span.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ColumnOption } from "../lib/version-pair.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { ComparisonList } from "./comparison-list.tsx";

const summaryOf = (entries: readonly SpanEntry[]) => {
  const changed = entries.filter((entry) => entry.kind === "changed").length;

  return `${changed} pasal berbeda di antara 2 versi ini.`;
};

/**
 * Two versions of a collection, the pasal that differ and, once `text` (the text of one of them)
 * is read, the runs of pasal that do not.
 */
export const CollectionCompare = (props: {
  comparison: Comparison;
  options: ColumnOption[];
  text?: ReaderText;
  /** The BAB of the law, each of which opens before its first pasal. */
  chapters: LawChapter[];
}) => {
  const entries = createMemo(() =>
    spanEntries(props.comparison.rows, props.text, props.chapters)
  );

  return (
    <ComparisonList
      comparison={props.comparison}
      options={props.options}
      entries={entries()}
      summary={summaryOf}
      hideable={props.text !== undefined}
    />
  );
};
