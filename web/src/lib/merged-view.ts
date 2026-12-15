import type { Collection, CollectionComparisonView } from "./collections.ts";
import { chaptersOfText } from "./compare-span.ts";
import { firstToLatestHref } from "./compare.ts";
import { changeYears, lawJenis } from "./document-view.ts";
import type { DocumentView, Fact, StripVersion } from "./document-view.ts";
import { tanggal } from "./labels.ts";
import { regulationsUrl } from "./regulations.ts";
import { isPresent } from "./text.ts";
import { choiceOf } from "./version-choice.ts";

const lawNamedBy = (facts: readonly Fact[], label: string) =>
  facts
    .flatMap(({ href, value }) =>
      isPresent(href) && isPresent(value) && label.includes(value)
        ? [{ href, label: value }]
        : []
    )
    .at(0);

const isOnStrip = (fact: Fact, points: readonly StripVersion[]) =>
  points.some(
    (point) =>
      point.by !== undefined &&
      point.by.href === fact.href &&
      point.by.label === fact.value
  );

/** A merged version of a collection on its base law's address (decision 0038). */
export const mergedView = (
  collection: Collection,
  comparison: CollectionComparisonView | null,
  lampiran?: { law: string; names: readonly string[] }
) => {
  const version = collection.merged;
  const jenis = lawJenis(version.base.href);
  const year = version.base.href.split("/").at(-2) ?? "";
  const here = version.versions.find((entry) => entry.href === collection.path);

  const comparing = (comparison?.chosen.length ?? 0) > 0;

  const choice = choiceOf(
    version.versions.map((entry, index) => ({
      label: entry.label,
      date: entry.date,
      href: entry.href,
      missing: entry.missing,
      here: entry.href === collection.path,
      by: index === 0 ? undefined : lawNamedBy(version.facts, entry.label),
    })),
    comparison
  );

  const amending = here
    ? version.amendments.filter((amendment) =>
        here.label.includes(amendment.label)
      )
    : [];

  return {
    jenis,
    crumbs: [
      jenis.root,
      { href: regulationsUrl({ tahun: year }), label: year },
      { label: version.base.label },
    ],
    eyebrow: version.baseTitle,
    title: version.title,
    subtitle: collection.named ? collection.title : undefined,
    status: {
      kind: "status",
      state: version.status?.key,
      label: version.status?.label,
      changed: changeYears(version.versions),
      generated: true,
      notes: comparing
        ? []
        : [
            ...(isPresent(here?.date)
              ? [{ text: `teks per ${tanggal(here.date)}` }]
              : []),
            ...(amending.length > 0
              ? [{ text: "setelah", names: amending }]
              : []),
          ],
    },
    versions: {
      versions: choice.versions,
      base: version.base.href,
      merged: true,
      compareHref:
        comparison === null ? undefined : firstToLatestHref(comparison),
      chosen: choice.chosen,
    },
    text: version.text,
    panel: {
      label: comparing ? "Yang berubah" : "Daftar isi",
      sections: [
        comparison !== null && comparing
          ? {
              kind: "changes",
              rows: comparison.rows,
              chapters: chaptersOfText(version.text),
            }
          : { kind: "toc", text: version.text, lampiran },
      ],
    },
    related: [
      {
        kind: "facts",
        title: "Undang-undang",
        facts: version.facts.filter(
          (fact) => !isOnStrip(fact, choice.versions)
        ),
      },
    ],
    body: { kind: "merged-text", collection, comparison },
    comparing: comparison?.requested === true,
    wideColumns: comparing,
  } satisfies DocumentView;
};
