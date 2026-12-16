import type { Collection, CollectionComparisonView } from "./collections.ts";
import { chaptersOfText } from "./compare-span.ts";
import { cited, lawJenis, namedIn, repealFacts } from "./document-view.ts";
import type {
  DocumentBody,
  DocumentView,
  Fact,
  PanelSection,
  RelatedSection,
  StripVersion,
} from "./document-view.ts";
import { lawCompareUrl } from "./paths.ts";
import { regulationsUrl } from "./regulations.ts";
import { chosenPair, columnOptions, originalLink } from "./version-pair.ts";

const isOnStrip = (fact: Fact, points: readonly StripVersion[]) =>
  points.some((point) =>
    (point.by ?? []).some(
      (law) => law.href === fact.href && law.label === fact.value
    )
  );

const relatedOf = (
  facts: readonly Fact[],
  base: string,
  points: readonly StripVersion[]
) => {
  const shown = facts.filter(
    (fact) => fact.href !== base && !isOnStrip(fact, points)
  );

  return shown.length === 0
    ? []
    : ([
        { kind: "facts", title: "Hubungan", facts: shown },
      ] satisfies RelatedSection[]);
};

/**
 * What a merged text's addresses read: the text itself (with whether it can be compared and the
 * law's Lampiran), or its comparison, which is absent while the browser fetches it.
 */
export type MergedPage =
  | {
      at: "text";
      comparable: boolean;
      lampiran?: { law: string; names: readonly string[] };
    }
  | { at: "comparison"; comparison?: CollectionComparisonView };

const pointsOf = (collection: Collection, reading: boolean) => {
  const { versions, facts } = collection.merged;
  const named = facts.map(({ href, value }) => ({ href, label: value }));

  return versions.map(
    (entry, index) =>
      ({
        label: entry.label,
        date: entry.date,
        href: entry.href,
        missing: entry.missing,
        here: reading && entry.href === collection.path,
        by: index === 0 ? undefined : namedIn(entry.label, named),
        id: entry.ids.findLast((id) => collection.comparedIds.includes(id)),
      }) satisfies StripVersion
  );
};

const panelOf = (collection: Collection, page: MergedPage) => {
  const { text } = collection.merged;

  return page.at === "comparison"
    ? {
        label: "Yang berubah",
        sections: [
          {
            kind: "changes",
            rows: page.comparison?.rows ?? [],
            chapters: chaptersOfText(text),
          } satisfies PanelSection,
        ],
      }
    : {
        label: "Daftar isi",
        sections: [
          { kind: "toc", text, lampiran: page.lampiran } satisfies PanelSection,
        ],
      };
};

const bodyOf = (
  collection: Collection,
  page: MergedPage,
  points: StripVersion[]
) => {
  if (page.at === "text") {
    return { kind: "merged-text", collection } satisfies DocumentBody;
  }

  return page.comparison
    ? ({
        kind: "merged-compare",
        collection,
        comparison: page.comparison,
        options: columnOptions(points, page.comparison.versions),
      } satisfies DocumentBody)
    : ({ kind: "compare-pending" } satisfies DocumentBody);
};

/** A merged version of a collection on its base law's address (decision 0038), or the comparison of its versions at that address's `bandingkan/` (decision 0055). */
export const mergedView = (collection: Collection, page: MergedPage) => {
  const version = collection.merged;
  const jenis = lawJenis(version.base.href);
  const year = version.base.href.split("/").at(-2) ?? "";
  const reading = page.at === "text";

  const points = pointsOf(collection, reading);

  return {
    jenis,
    crumbs: [
      jenis.root,
      { href: regulationsUrl({ tahun: year }), label: year },
      reading
        ? { label: version.base.label }
        : { href: version.base.href, label: version.base.label },
      ...(reading ? [] : [{ label: "Bandingkan" }]),
    ],
    eyebrow: version.baseTitle,
    title: version.title,
    subtitle: collection.named ? collection.title : undefined,
    status: {
      kind: "status",
      state: version.status?.key,
      label: version.status?.label,
      revokedBy: collection.revokedBy.map(cited),
      notes: [],
    },
    versions: {
      versions: points,
      base: version.base.href,
      merged: true,
      compare:
        reading && page.comparable
          ? originalLink(points, (pair) =>
              lawCompareUrl(version.base.href, pair)
            )
          : undefined,
      chosen: chosenPair(
        page.at === "comparison" ? page.comparison : undefined
      ),
    },
    text: version.text,
    panel: panelOf(collection, page),
    related: relatedOf(
      [...version.facts, ...repealFacts(collection.revokedBy)],
      version.base.href,
      points
    ),
    body: bodyOf(collection, page, points),
    comparing: !reading,
  } satisfies DocumentView;
};
