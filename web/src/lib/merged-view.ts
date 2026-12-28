import { lawCitation } from "./citation.ts";
import type { Collection, CollectionComparisonView } from "./collections.ts";
import { chaptersOfText } from "./compare-span.ts";
import { cited, lawJenis, namedIn, relationFacts } from "./document-view.ts";
import type {
  TopicLink,
  DocumentBody,
  DocumentView,
  LawLampiran,
  PanelSection,
  RelatedSection,
  StripVersion,
  VersionStripView,
} from "./document-view.ts";
import { incompleteNotice } from "./incomplete-notice.ts";
import { isGone, tanggal } from "./labels.ts";
import { regulationsUrl } from "./regulations.ts";
import { unreadNotice } from "./unread-notice.ts";
import { stripNotice } from "./version-notice.ts";
import { chosenPair, columnOptions } from "./version-pair.ts";

const relatedOf = (collection: Collection) => {
  const facts = relationFacts(collection);

  return facts.length === 0
    ? []
    : ([
        { kind: "facts", title: "Hubungan", facts },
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
      /** The date of the version in the address (`/uu/11/2008/2016-11-25/`); none at the law's own address. */
      dated?: string;
      lampiran?: LawLampiran;
      topics?: TopicLink[];
    }
  | { at: "comparison"; comparison?: CollectionComparisonView };

const pointsOf = (collection: Collection, reading: boolean) => {
  const { versions, amendedBy } = collection.merged;

  return versions.map(
    (entry, index) =>
      ({
        label: entry.label,
        date: entry.date,
        href: entry.href,
        missing: entry.missing,
        here: reading && entry.href === collection.path,
        by: index === 0 ? undefined : namedIn(entry.label, amendedBy),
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
  strip: VersionStripView,
  note: string | undefined
) => {
  if (page.at === "text") {
    return {
      kind: "merged-text",
      collection,
      cite: lawCitation(collection.merged.base.label, strip.base, strip),
      lampiran: page.lampiran,
      note,
    } satisfies DocumentBody;
  }

  return page.comparison
    ? ({
        kind: "merged-compare",
        collection,
        comparison: page.comparison,
        options: columnOptions(strip.versions, page.comparison.versions),
      } satisfies DocumentBody)
    : ({ kind: "compare-pending" } satisfies DocumentBody);
};

const pageBelow = (page: MergedPage) => {
  if (page.at === "comparison") {
    return "Bandingkan";
  }

  return page.dated === undefined ? undefined : `Versi ${tanggal(page.dated)}`;
};

/** A merged version of a collection on its base law's address (decision 0038), or the comparison of its versions at that address's `bandingkan/` (decision 0055). */
export const mergedView = (collection: Collection, page: MergedPage) => {
  const version = collection.merged;
  const jenis = lawJenis(version.base.href);
  const year = version.base.href.split("/").at(-2) ?? "";
  const reading = page.at === "text";

  const below = pageBelow(page);
  const points = pointsOf(collection, reading);

  const explanation = version.text.explanation
    ? `Penjelasan menurut teks asli ${version.textOf ?? version.base.label}.`
    : undefined;

  const strip = {
    versions: points,
    base: version.base.href,
    merged: true,
    chosen: chosenPair(page.at === "comparison" ? page.comparison : undefined),
  } satisfies VersionStripView;

  const notice = reading
    ? stripNotice(strip, page.comparable, isGone(version.status?.key))
    : undefined;

  const noted = notice !== undefined && "note" in notice ? notice : undefined;

  const shown =
    noted !== undefined && explanation !== undefined
      ? { ...noted, note: `${noted.note} ${explanation}` }
      : notice;

  return {
    jenis,
    crumbs: [
      ...jenis.trail,
      { href: regulationsUrl({ tahun: year }), label: year },
      ...(below === undefined
        ? [{ label: version.base.label }]
        : [
            { href: version.base.href, label: version.base.label },
            { label: below },
          ]),
    ],
    eyebrow: version.baseTitle,
    title: version.title,
    subtitle: collection.named ? collection.title : undefined,
    topics: page.at === "text" ? page.topics : undefined,
    status: {
      kind: "status",
      state: version.status?.key,
      label: version.status?.label,
      revokedBy: collection.revokedBy.map(cited),
      notes: [],
    },
    versions: strip,
    text: version.text,
    panel: panelOf(collection, page),
    related: relatedOf(collection),
    body: bodyOf(
      collection,
      page,
      strip,
      noted === undefined ? explanation : undefined
    ),
    notice: shown,
    warnings: reading
      ? [unreadNotice(version.unread), incompleteNotice(version)].flatMap(
          (warning) => warning ?? []
        )
      : [],
    comparing: !reading,
  } satisfies DocumentView;
};
