import type { Change } from "../lib/change.ts";
import { draftSpanEntries, hasUnchanged } from "../lib/compare-span.ts";
import type { SpanEntry } from "../lib/compare-span.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { ComparisonList } from "./comparison-list.tsx";

const presetsOf = (versions: Comparison["versions"]) => {
  const ids = versions.map((entry) => entry.id);

  return ids.length > 2
    ? [
        { label: "Pertama dan terakhir", ids: [ids[0], ids.at(-1) ?? ""] },
        { label: "Dua terakhir", ids: ids.slice(-2) },
      ]
    : [];
};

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

const summaryOf = (
  comparison: Comparison,
  entries: SpanEntry[],
  pasal: string
) => {
  const { rows } = comparison;
  const same = new Set(comparison.chosen).size < 2;

  if (same) {
    return "Dua versi yang sama.";
  }

  if (pasal === "") {
    return totalsOf(rows);
  }

  return entries.length > 0
    ? `Pasal ${pasal} dalam 2 versi.`
    : `Pasal ${pasal} tidak ada dalam 2 versi ini.`;
};

/**
 * Two documents of a bill, every pasal of both paired by content: the rows that changed (or only
 * their number), and the runs of pasal that did not, once `text` (the newer document's) is read.
 */
export const DraftCompare = (props: {
  comparison: Comparison;
  text?: ReaderText;
}) => (
  <ComparisonList
    comparison={props.comparison}
    onDemand
    entries={(pasal) =>
      draftSpanEntries(props.comparison.rows, props.text, pasal)
    }
    summary={(entries, pasal) => summaryOf(props.comparison, entries, pasal)}
    presets={presetsOf(props.comparison.versions)}
    hideable={hasUnchanged(props.comparison.rows)}
  />
);
