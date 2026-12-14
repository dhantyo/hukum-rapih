import { spanEntries } from "../lib/compare-span.ts";
import type { SpanEntry } from "../lib/compare-span.ts";
import type { Comparison } from "../lib/compare.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { columnsHref } from "./compare-bar.tsx";
import { ComparisonList } from "./comparison-list.tsx";

/** Where the "Bandingkan versi" button of the side panel leads: the first version against the
 * latest. */
export const firstToLatestHref = (comparison: Comparison) =>
  columnsHref(
    [comparison.versions[0]?.id ?? "", comparison.versions.at(-1)?.id ?? ""],
    ""
  );

const presetsOf = (versions: Comparison["versions"]) => {
  const ids = versions.map((entry) => entry.id);

  return [
    { label: "Asli dan terbaru", ids: [ids[0] ?? "", ids.at(-1) ?? ""] },
    { label: "Perubahan terakhir", ids: ids.slice(-2) },
  ];
};

const summaryOf = (entries: SpanEntry[], pasal: string) => {
  const count = entries.filter(
    (entry) => pasal !== "" || entry.kind === "changed"
  ).length;

  if (pasal === "") {
    return `${count} pasal berbeda di antara 2 versi ini.`;
  }

  return count > 0
    ? `Pasal ${pasal} dalam 2 versi.`
    : `Pasal ${pasal} tidak berubah di antara perubahan yang kami punya.`;
};

/**
 * Two versions of a collection, the pasal that differ and, once `text` (the text of one of them)
 * is read, the runs of pasal that do not.
 */
export const CollectionCompare = (props: {
  comparison: Comparison;
  onDemand?: boolean;
  text?: ReaderText;
}) => (
  <ComparisonList
    comparison={props.comparison}
    onDemand={props.onDemand}
    entries={(pasal) => spanEntries(props.comparison.rows, props.text, pasal)}
    summary={summaryOf}
    presets={presetsOf(props.comparison.versions)}
    hideable={props.text !== undefined}
  />
);
