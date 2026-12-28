import type { DraftBill } from "../server/records/draft.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import type { Citation } from "./citation.ts";
import type { CollectionComparisonView, Collection } from "./collections.ts";
import type { LawChapter } from "./compare-span.ts";
import type { Comparison } from "./compare.ts";
import type { ComparedPasal } from "./compared-pasal.ts";
import { JENIS } from "./labels.ts";
import { DRAFT_PREFIX, jenisOf, lawCite } from "./paths.ts";
import { BILLS_URL, PERATURAN_PATH } from "./regulations.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";
import type { ColumnOption } from "./version-pair.ts";

/** A topic a law is in, as its record names it. */
export interface TopicLink {
  name: string;
  href: string;
}

/** One step of the breadcrumbs; the page itself, last, has no address. */
export interface Crumb {
  href?: string;
  label: string;
}

/** A version on the strip under a title (`VersionStrip`). */
export interface StripVersion {
  label: string;
  date: string | null;
  href?: string;
  missing: boolean;
  here: boolean;
  /** The laws that made this version, when the page has a link to each: the row names them in place of the label. */
  by?: Required<Name>[];
  /** The id of the version this point stands for in a comparison, when the point has text and a
   * comparison lists it. */
  id?: string;
}

/** A link to a comparison. */
export interface CompareLink {
  href: string;
  label: string;
}

/** A named law or document, a link when it has an address. */
export interface Name {
  label: string;
  href?: string;
}

/** One line of what is known of a document, with one value or a list of `links`; a fact with neither is left out. */
export interface Fact {
  label: string;
  value?: string | null;
  links?: Name[];
}

/** A button to where a text comes from: its PDF, or a page on another site. */
export interface SourceLink {
  label: string;
  href: string;
  leads: "download" | "visit";
}

/**
 * The kind of document a page shows, as data (decision 0046): what a page says of its kind is
 * read from here, so a page never branches on it.
 */
export interface Jenis {
  /** The kind's name in full: "Rancangan Undang-Undang". */
  label: string;
  /** The first crumbs: where the kind is listed. */
  trail: Crumb[];
  /** The path its documents live under: "/uu", "/ruu". */
  prefix: string;
}

const PERATURAN_CRUMB: Crumb = { href: PERATURAN_PATH, label: "Peraturan" };

/** The kind of a law from its path (`/uu/11/2008/`), which `lawPath` has checked. */
export const lawJenis = (path: string) => {
  const jenis = jenisOf(path);

  return {
    label: JENIS[jenis].label,
    trail: [PERATURAN_CRUMB],
    prefix: `/${jenis}`,
  } satisfies Jenis;
};

export const BILL_JENIS: Jenis = {
  label: "Rancangan Undang-Undang",
  trail: [PERATURAN_CRUMB, { href: BILLS_URL, label: "Sedang dibahas" }],
  prefix: DRAFT_PREFIX,
};

/** What the line under the title says: where the document stands, or where its text came from. */
export type StatusView =
  | {
      kind: "status";
      /** The state's key ("berlaku", "dicabut", "ruu"); "dicabut" and "tidak_berlaku" read as gone. */
      state: string | null | undefined;
      label: string | null | undefined;
      /** The laws that repealed it, for the reason after the state ("dicabut oleh UU 8/2012"). */
      revokedBy?: Name[];
      /** What follows the state: a law's date ("Diundangkan 28 Oktober 2026") and MK ruling, a bill's last stage. */
      notes: { text: string; names?: Name[] }[];
    }
  | {
      kind: "provenance";
      provenance: "official" | "archive" | "media" | "leak" | "none";
    };

export interface VersionStripView {
  versions: StripVersion[];
  /** The address of the document the versions belong to (`lawAddress`). */
  base: string;
  merged: boolean;
  /** The one button that compares the version being read with the original (decision 0057); none
   * on a page that compares, and none on the original. */
  compare?: CompareLink;
  /** The two versions a comparison shows, left then right: the strip marks them, and no point is
   * "here". */
  chosen?: readonly [left: string, right: string];
}

/** A button of the notice bar: a link with the words on it. */
export interface NoticeLink {
  href: string;
  label: string;
}

/**
 * The bar above a law's text that says which text is being read and where else to go (decision
 * 0060): `older-version` (a merged text that is not the newest), `latest-version` (the newest one), `amending-law` (a law that
 * changed another, with the text it made) and `original-text` (the base law's own text, where a
 * merged text exists); or that the text is out of date: `unread-changes` (an omnibus law changed
 * it and the change is not in it, decision 0083). `text` is page chrome, never part of a law's text.
 */
export type NoticeView =
  | { kind: "older-version"; text: string; links: NoticeLink[]; note: string }
  | {
      kind: "latest-version";
      text: string;
      /** The change that made it and its date, for a page without the version strip, which says both. */
      made: string;
      links: NoticeLink[];
      note: string;
    }
  | { kind: "amending-law"; text: string; links: NoticeLink[] }
  | { kind: "original-text"; text: string; links: NoticeLink[] }
  | { kind: "unread-changes"; text: string; links: NoticeLink[] }
  | { kind: "incomplete"; text: string; links: NoticeLink[] };

/** A law's path and the names of its Lampiran, each on a page of its own. */
export interface LawLampiran {
  law: string;
  names: readonly string[];
}

/** What a comparison's side panel lists: the pasal that changed. */
export interface ComparedChanges {
  rows: ComparedPasal[];
  /** A law's BAB, for the divider each opens; a bill's rows carry their own. */
  chapters?: LawChapter[];
  /** The rows are a bill's pair, which lists every pasal and keeps the file's order. */
  draft?: boolean;
  /** The newer document of a bill's pair, which names its BAB; absent until it is read. */
  text?: ReaderText;
}

/**
 * What is known of the whole document (decision 0050). The facts and the way to its sources stand in
 * the title block; a bill's stages and its documents open from one line above the text (decision 0107).
 */
export type RelatedSection =
  | { kind: "facts"; facts: Fact[] }
  | { kind: "sources"; links: SourceLink[] }
  | {
      kind: "journey";
      slug: string;
      stages: DraftBill["stages"];
      documents: DraftBill["documents"];
    };

/**
 * What the page holds under the head, by kind: `missing` (a law whose text is not in the corpus:
 * why, and where its PDF is), `law-text` (a law's own text), `merged-text` (a merged text of a
 * collection), `draft-text` (one bill document's text), `draft-index` (a bill with no document
 * text: its stages and documents) and, on a comparison's address (decision 0055),
 * `merged-compare` (two versions of a collection), `draft-compare` (two documents of a bill;
 * `text` is the newer one's, for the pasal left unchanged) and `compare-pending` (the
 * comparison is being fetched in the browser). `loading` is a comparison being read again.
 */
export type DocumentBody =
  | {
      kind: "missing";
      reason: "ocr" | "unparsed" | "pending";
      pdf: string | null;
    }
  | { kind: "law-text"; path: string; lampiran: LawLampiran; cite: Citation }
  | {
      kind: "merged-text";
      collection: Collection;
      cite: Citation;
      lampiran?: LawLampiran;
      /** Where its Penjelasan comes from, above the text, when no notice holds the line. */
      note?: string;
    }
  | { kind: "draft-text"; slug: string; id: string; cite: Citation }
  | {
      kind: "draft-index";
      slug: string;
      stages: DraftBill["stages"];
      documents: DraftBill["documents"];
    }
  | {
      kind: "merged-compare";
      collection: Collection;
      comparison: CollectionComparisonView;
      /** The versions of the strip, as the pickers of the two columns list them. */
      options: ColumnOption[];
    }
  | {
      kind: "draft-compare";
      comparison: Comparison;
      options: ColumnOption[];
      text?: ReaderText;
      loading: boolean;
    }
  | { kind: "compare-pending" };

/**
 * Everything a document page shows, as plain data: one record for a law's own text, a merged
 * text and a bill's document (decision 0046). `DocumentPage` draws it; `lawView`, `mergedView`
 * and `billView` build it from the records the page already reads.
 */
export interface DocumentView {
  jenis: Jenis;
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  subtitle?: string;
  status: StatusView;
  /** Absent when the document has no other version to show. */
  versions?: VersionStripView;
  /** The text on the page: the reading filter and the settings in the header offer its parts. */
  text?: TextOutline;
  /** What changed, for a comparison's side panel; no other page has one. */
  changes?: ComparedChanges;
  /** What is known of the whole document, in reading order. */
  related: RelatedSection[];
  body: DocumentBody;
  /** Which text this is and where else to go; none when the page needs no explaining, and none on a comparison. */
  notice?: NoticeView;
  /** What the text on the page lacks, above the notice. */
  warnings?: NoticeView[];
  /** The page is a comparison's: the panel moves into the drawer below 1344px. */
  comparing: boolean;
}

/** A law named by its citation ("UU 8/2012") when its address gives one, else as the record names it. */
export const cited = (law: { label: string; href?: string | null }) => ({
  label: (isPresent(law.href) ? lawCite(law.href) : undefined) ?? law.label,
  href: law.href ?? undefined,
});

const upperFirst = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** A law as the record links it. */
interface LinkedLaw {
  label: string;
  href?: string | null;
}

/**
 * What a law says of others: what it did to other laws ("Mengubah", "Mencabut", with the
 * verb as the record gives it), then the laws that revoked it ("Dicabut oleh"), each verb once with
 * all its laws. That a law amended or revoked another is stated in the record.
 */
export const relationFacts = (law: {
  relations: readonly (LinkedLaw & { verb: string })[];
  revokedBy: readonly LinkedLaw[];
}) => {
  const byVerb = Map.groupBy(law.relations, ({ verb }) => upperFirst(verb));

  return [
    ...byVerb
      .entries()
      .map(([label, laws]) => ({ label, links: laws.map(cited) })),
    ...(law.revokedBy.length === 0
      ? []
      : [{ label: "Dicabut oleh", links: law.revokedBy.map(cited) }]),
  ] satisfies Fact[];
};

/** The laws of `laws` that `label` names ("Setelah UU 1/2020 dan UU 2/2020"), in the order it names them; none when it names no law that has a link. */
export const namedIn = (label: string, laws: readonly Name[]) => {
  const named = laws
    .flatMap(({ href, label: name }) =>
      isPresent(href) && label.includes(name) ? [{ href, label: name }] : []
    )
    .toSorted((a, b) => label.indexOf(a.label) - label.indexOf(b.label));

  return named.length === 0 ? undefined : named;
};

/** Whether a view part (a status, a related section, a body) is of the `kind` asked for. */
export const isKind = <T extends { kind: string }, K extends T["kind"]>(
  value: T,
  kind: K
): value is Extract<T, { kind: K }> => value.kind === kind;

/** The view part when it is of the `kind` asked for, else undefined: for a `<Match when>`. */
export const ofKind = <T extends { kind: string }, K extends T["kind"]>(
  value: T,
  kind: K
) => (isKind(value, kind) ? value : undefined);
