import type { LawRecord } from "../server/records/law.ts";
import { relationFacts } from "./document-view.ts";
import type {
  Fact,
  RelatedSection,
  SourceLink,
  TopicLink,
} from "./document-view.ts";
import { isGone, tanggal } from "./labels.ts";
import { isPresent } from "./text.ts";

/** What a law's record says of its making and of where its text comes from. */
export type LawOrigin = Pick<
  LawRecord,
  | "archive"
  | "date"
  | "initiator"
  | "official"
  | "pdf"
  | "place"
  | "promulgated"
  | "source"
  | "sourceName"
  | "status"
  | "year"
>;

/** The origin of `law` alone, for a page that shows another text of it. */
export const originOf = (law: LawOrigin) =>
  ({
    archive: law.archive,
    date: law.date,
    initiator: law.initiator,
    official: law.official,
    pdf: law.pdf,
    place: law.place,
    promulgated: law.promulgated,
    source: law.source,
    sourceName: law.sourceName,
    status: law.status,
    year: law.year,
  }) satisfies LawOrigin;

const headDate = (law: LawOrigin) =>
  isGone(law.status)
    ? undefined
    : [
        { label: "Diundangkan", date: law.promulgated },
        { label: "Ditetapkan", date: law.date },
      ].find(({ date }) => date?.startsWith(`${law.year}-`) === true);

/**
 * The clause after a law's state: its promulgation ("Diundangkan 28 Oktober 2026"), else its
 * enactment; none for a law no longer in force. A law is numbered in the year it is promulgated, so
 * a date of another year is not put there (the record of UU 7/2024 says it was enacted in 2026); it
 * stays among the facts.
 */
export const dateNotes = (law: LawOrigin) => {
  const head = headDate(law);

  return isPresent(head?.date)
    ? [{ text: `${head.label} ${tanggal(head.date)}` }]
    : [];
};

const enactedFact = (law: LawOrigin) =>
  ({
    label: "Ditetapkan",
    value: isPresent(law.date)
      ? `${tanggal(law.date)}${isPresent(law.place) ? `, ${law.place}` : ""}`
      : null,
  }) satisfies Fact;

const promulgatedFacts = (law: LawOrigin) =>
  isPresent(law.promulgated) && headDate(law)?.label !== "Diundangkan"
    ? [{ label: "Diundangkan", value: tanggal(law.promulgated) }]
    : [];

const sourceLinks = (law: LawOrigin, merged: boolean) =>
  [
    {
      label: merged ? "Unduh PDF resmi teks asli" : "Unduh PDF resmi",
      href: law.pdf,
      leads: "download" as const,
    },
    {
      label: `Buka di ${law.sourceName}`,
      href: law.source,
      leads: "visit" as const,
    },
    {
      label: "Buka salinan arsip",
      href: law.archive,
      leads: "visit" as const,
    },
  ].flatMap(({ href, ...link }) =>
    isPresent(href) ? [{ ...link, href }] : []
  ) satisfies SourceLink[];

/**
 * What is known of a law, in one order on every law: the laws it is related to, the rest of the record,
 * then where the text comes from. `merged` is a text put together from its amendments,
 * whose official PDF is the one of the original.
 */
export const lawSections = (law: {
  origin: LawOrigin | undefined;
  relations: Parameters<typeof relationFacts>[0];
  /** Facts before the relations: the law an amending law changes. */
  first?: Fact[];
  topics?: TopicLink[];
  merged: boolean;
  /** The law is no longer in force: its banner names the laws that revoked it. */
  gone: boolean;
}) => {
  const related = [
    ...(law.first ?? []),
    ...relationFacts({
      ...law.relations,
      revokedBy: law.gone ? [] : law.relations.revokedBy,
    }),
  ];

  const { origin } = law;

  const recorded =
    origin === undefined
      ? []
      : [
          ...promulgatedFacts(origin),
          enactedFact(origin),
          { label: "Oleh", value: origin.official },
          { label: "Pemrakarsa", value: origin.initiator },
        ];

  return [
    {
      kind: "facts",
      facts: [
        ...related,
        ...recorded,
        {
          label: "Topik",
          links: (law.topics ?? []).map(({ name, href }) => ({
            label: name,
            href,
          })),
        },
      ],
    },
    {
      kind: "sources",
      links: origin === undefined ? [] : sourceLinks(origin, law.merged),
    },
  ] satisfies RelatedSection[];
};
