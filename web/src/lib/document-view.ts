import type { DraftBill } from "../server/records/draft.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import type { CollectionComparisonView, Collection } from "./collections.ts";
import type { LawChapter } from "./compare-span.ts";
import type { Comparison, LawComparison } from "./compare.ts";
import type { ComparedPasal } from "./compared-pasal.ts";
import { JENIS } from "./labels.ts";
import type { ComparedLaw } from "./law-page.ts";
import { DRAFT_PREFIX, jenisOf } from "./paths.ts";
import { BILLS_URL, PERATURAN_PATH } from "./regulations.ts";
import type { TextOutline } from "./text-outline.ts";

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
  /** The law that made this version, when the page has a link to it: its name in the label is that link. */
  by?: Required<Name>;
  /** The id of the comparison's version this point stands for, when the page compares and the
   * point has text. */
  id?: string;
}

/** One line of a block of facts beside the text; a fact with no value is left out. */
export interface Fact {
  label: string;
  value?: string | null;
  href?: string | null;
}

/** A named law or document, a link when it has an address. */
export interface Name {
  label: string;
  href?: string;
}

/**
 * The kind of document a page shows, as data (decision 0046): what a page says of its kind is
 * read from here, so a page never branches on it.
 */
export interface Jenis {
  /** The kind's name in full: "Rancangan Undang-Undang". */
  label: string;
  /** The first crumb: where the kind is listed. */
  root: Crumb;
  /** The path its documents live under: "/uu", "/ruu". */
  prefix: string;
}

/** The kind of a law from its path (`/uu/11/2008/`), which `lawPath` has checked. */
export const lawJenis = (path: string) => {
  const jenis = jenisOf(path);

  return {
    label: JENIS[jenis].label,
    root: { href: PERATURAN_PATH, label: "Peraturan" },
    prefix: `/${jenis}`,
  } satisfies Jenis;
};

export const BILL_JENIS: Jenis = {
  label: "Rancangan Undang-Undang",
  root: { href: BILLS_URL, label: "Sedang dibahas" },
  prefix: DRAFT_PREFIX,
};

/** What the line under the title says: where the document stands, or where its text came from. */
export type StatusView =
  | {
      kind: "status";
      /** The state's key ("berlaku", "dicabut", "ruu"); "dicabut" and "tidak_berlaku" read as gone. */
      state: string | null | undefined;
      label: string | null | undefined;
      revokedBy?: Name[];
      /** The years it changed in. */
      changed: string[];
      /** A merged text: tagged "disusun otomatis". */
      generated?: boolean;
      /** The facts after the state, each a clause: "ditetapkan 5 April 2008", "mengubah UU 1/2024". */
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
  compareHref?: string;
  /** The two versions a comparison shows, left then right: the strip then chooses them, and no
   * point is "here". */
  chosen?: readonly [left: string, right: string];
}

/** What the side panel holds: only ways to move through the text. */
export type PanelSection =
  | {
      kind: "toc";
      text: TextOutline;
      comparison?: LawComparison;
      /** A law's path and the names of its Lampiran, each on a page of its own. */
      lampiran?: { law: string; names: readonly string[] };
    }
  | {
      kind: "changes";
      rows: ComparedPasal[];
      /** A law's BAB, for the divider each opens; a bill's rows carry their own. */
      chapters?: LawChapter[];
      /** The rows are a bill's pair, which lists every pasal and keeps the file's order. */
      draft?: boolean;
    };

/**
 * What surrounds the text (decision 0050): facts, a bill's stages and its documents. They sit in
 * the right rail under the version strip, and under it in the head where there is no rail.
 */
export type RelatedSection =
  | {
      kind: "facts";
      title: string;
      facts: Fact[];
      /** Links under the facts, each to a comparison. */
      links?: { href: string; label: string }[];
    }
  | { kind: "stages"; stages: DraftBill["stages"] }
  | { kind: "documents"; slug: string; documents: DraftBill["documents"] };

/**
 * What the page holds under the head, by kind: `missing` (a law whose text is not in the corpus:
 * why, and where its PDF is), `law-text` (a law's own text, with the comparison placed in it
 * when the address asks for one), `merged-text` (a merged text of a collection, or its
 * comparison), `draft-text` (one bill document's text), `draft-compare` (two documents of a bill,
 * compared; `text` is the newer one's, for the pasal left unchanged) and `draft-index` (a bill with
 * no document text: its stages and documents). `loading` is a comparison being read.
 */
export type DocumentBody =
  | {
      kind: "missing";
      reason: "ocr" | "unparsed" | "pending";
      pdf: string | null;
    }
  | { kind: "law-text"; path: string; compared?: ComparedLaw }
  | {
      kind: "merged-text";
      collection: Collection;
      comparison: CollectionComparisonView | null;
    }
  | {
      kind: "draft-text";
      slug: string;
      id: string;
      loading: boolean;
    }
  | {
      kind: "draft-compare";
      comparison: Comparison;
      text?: ReaderText;
      loading: boolean;
    }
  | {
      kind: "draft-index";
      slug: string;
      stages: DraftBill["stages"];
      documents: DraftBill["documents"];
      loading: boolean;
    };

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
  /** The text on the page: the settings in the header offer its parts. */
  text?: TextOutline;
  /** The side panel: the text's contents, or what changed. No section: no panel. */
  panel: { label: string; sections: PanelSection[] };
  /** What surrounds the text, in the right rail under the version strip. */
  related: RelatedSection[];
  body: DocumentBody;
  /** The page holds a comparison: the panel moves into the drawer below 1344px. */
  comparing: boolean;
  /** The comparison's columns are wide: the text starts flush at every width. */
  wideColumns: boolean;
}

/** The years a document changed in: of every version after the first that has a date, oldest first, each once. */
export const changeYears = (versions: { date: string | null }[]) => [
  ...new Set(
    versions
      .slice(1)
      .flatMap((version) =>
        version.date === null ? [] : [version.date.slice(0, 4)]
      )
  ),
];

/** Whether a view part (a status, a panel section, a body) is of the `kind` asked for. */
export const isKind = <T extends { kind: string }, K extends T["kind"]>(
  value: T,
  kind: K
): value is Extract<T, { kind: K }> => value.kind === kind;

/** The view part when it is of the `kind` asked for, else undefined: for a `<Match when>`. */
export const ofKind = <T extends { kind: string }, K extends T["kind"]>(
  value: T,
  kind: K
) => (isKind(value, kind) ? value : undefined);
