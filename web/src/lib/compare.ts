import * as v from "valibot";

import type { ReaderText } from "../server/records/reader-text.ts";
import {
  fromDraftPair,
  fromLawPair,
  sidesOfColumns,
} from "./compared-pasal.ts";
import type {
  ComparedPasal,
  Columns,
  Side,
  VersionChoice,
} from "./compared-pasal.ts";
import { docTypeLabel, draftVersionName } from "./labels.ts";
import type {
  CollectionVersions,
  DraftPair,
  VersionPair,
} from "./pair-records.ts";
import { compareRequest } from "./schemas.ts";
import { isPresent } from "./text.ts";

export interface Comparison {
  versions: VersionChoice[];
  /** The address asked for a comparison (`?v`), whether or not it could be shown. */
  requested: boolean;
  /** The address named a version the collection does not have. */
  unknown: boolean;
  /** Ids of the two columns, left to right; empty unless a comparison is shown. */
  chosen: string[];
  /** The pasal of the comparison: the ones that differ between the two columns, in number order,
   * for a law; every pasal of both documents, in the pair file's order, for a bill. */
  rows: ComparedPasal[];
  /** Amendments between the first and last version shown that the collection does not record. */
  gap: number;
  /** The browser could not load the comparison the address asks for; this is the one that was on
   * screen before. */
  failed?: boolean;
}

/** What the published comparison files of a release make of a request. `release` is the release
 * they were read from, so the browser can fetch the same files itself. */
export interface PublishedComparison extends Comparison {
  release: string;
}

/** What a law page makes of a comparison: only the pasal its text has, and where each pasal it
 * lacks goes (after the pasal before it, by that pasal's eId). */
export interface LawComparison extends Comparison {
  after: Record<string, string[]>;
}

export interface ColumnSelection {
  requested: boolean;
  unknown: boolean;
  /** Null unless a comparison is shown. */
  columns: Columns | null;
}

/** The `v` of the search: a comma list. */
export interface CompareRequest {
  v?: string;
}

const SEPARATOR = ",";
const MOST_COLUMNS = 2;
const NUMBER = /^(?<digits>\d+)(?<suffix>[A-Za-z]*)$/u;

/** The address for a choice of the two versions, as a person would type it: `?v=a,b`, then
 * `&pasal=5` when a filter is set. */
export const columnsHref = (ids: string[], pasal = "") => {
  const query = new URLSearchParams({ v: ids.join(SEPARATOR) });

  if (pasal !== "") {
    query.set("pasal", pasal);
  }

  return `?${query.toString().replaceAll("%2C", SEPARATOR)}`;
};

/** Where the "Bandingkan versi" button of the side panel leads: the first version against the
 * latest. */
export const firstToLatestHref = (comparison: Pick<Comparison, "versions">) =>
  columnsHref(
    [comparison.versions[0]?.id ?? "", comparison.versions.at(-1)?.id ?? ""],
    ""
  );

/** The request a server function is asked for. Its arguments travel as JSON, which cannot carry
 * `undefined`, so a choice not made is left out. */
export const comparisonRequest = (request: CompareRequest) =>
  request.v === undefined ? ({} satisfies CompareRequest) : { v: request.v };

const notAsked = {
  requested: false,
  unknown: false,
  columns: null,
} satisfies ColumnSelection;

/** The address named something that is not a version, or the request was not valid. */
export const unknownSelection = {
  requested: true,
  unknown: true,
  columns: null,
} satisfies ColumnSelection;

const shown = (columns: Columns) =>
  ({ requested: true, unknown: false, columns }) satisfies ColumnSelection;

const adjacent = (index: number, count: number) => {
  if (index < 0 || count < 2) {
    return unknownSelection;
  }

  return shown(index === 0 ? [0, 1] : [index - 1, index]);
};

/**
 * Which versions the address asks for, left to right (`?v=a,b`). A single version stands for
 * that version against the one before it (the first against the next); `?v` with nothing in it
 * stands for the first version against the latest; more than two are an unknown selection.
 */
export const pickColumns = (ids: string[], request: CompareRequest) => {
  if (request.v === undefined) {
    return notAsked;
  }

  const named = request.v.split(SEPARATOR).filter((id) => id !== "");

  const columns = named.map((id) => ids.indexOf(id));

  if (columns.includes(-1) || columns.length > MOST_COLUMNS) {
    return unknownSelection;
  }

  if (columns.length === 0) {
    return ids.length > 1 ? shown([0, ids.length - 1]) : unknownSelection;
  }

  return columns.length === 1
    ? adjacent(columns[0], ids.length)
    : shown([columns[0], columns[1]]);
};

/** `pickColumns` for a request that came from the address, which is checked first. */
export const selectColumns = (ids: string[], request: CompareRequest) => {
  const choice = v.safeParse(compareRequest, request);

  return choice.success ? pickColumns(ids, choice.output) : unknownSelection;
};

/** The older and the newer version of a published pair, by id. */
export type PairIds = readonly [older: string, newer: string];

const oldestFirst = (ids: string[], from: number, to: number) =>
  from < to
    ? ([ids[from], ids[to]] satisfies PairIds)
    : ([ids[to], ids[from]] satisfies PairIds);

/** The published pair behind the two columns, older version first as it is stored (null when
 * no comparison is shown or both columns are the same version). */
export const pairOf = (ids: string[], { columns }: ColumnSelection) => {
  if (columns === null || columns[0] === columns[1]) {
    return null;
  }

  return oldestFirst(ids, columns[0], columns[1]);
};

const number = (num: string) => NUMBER.exec(num)?.groups;

/** Pasal numbers in reading order: 5, 5A, 5B, 6, 17. */
export const byNumber = (x: string, y: string) => {
  const a = number(x);
  const b = number(y);

  return (
    Number(a?.digits) - Number(b?.digits) ||
    (a?.suffix ?? "").localeCompare(b?.suffix ?? "") ||
    x.localeCompare(y)
  );
};

const choiceOf = ({ id, label, cite, date }: CollectionVersions[number]) => ({
  id,
  label,
  cite,
  date,
});

const citationsOf = (versions: CollectionVersions, columns: Columns) =>
  [versions[columns[0]].cite, versions[columns[1]].cite] as const;

const comparisonOf = (
  versions: CollectionVersions,
  selection: ColumnSelection,
  rows: ComparedPasal[]
) => {
  const { columns } = selection;

  return {
    versions: versions.map(choiceOf),
    requested: selection.requested,
    unknown: selection.unknown,
    chosen:
      columns === null ? [] : columns.map((column) => versions[column].id),
    rows,
    gap:
      columns === null
        ? 0
        : versions
            .slice(Math.min(...columns) + 1, Math.max(...columns) + 1)
            .reduce((total, version) => total + version.gap, 0),
  } satisfies Comparison;
};

/**
 * The pasal of a law that differ between the two columns, each with both columns' text. `pair`
 * is the published comparison of the two, stored older version first (null when both columns
 * are the same version).
 */
export const compareColumns = (
  versions: CollectionVersions,
  selection: ColumnSelection,
  pair: VersionPair | null
) => {
  const { columns } = selection;

  if (columns === null || pair === null) {
    return comparisonOf(versions, selection, []);
  }

  const sides = sidesOfColumns(columns);
  const citations = citationsOf(versions, columns);

  return comparisonOf(
    versions,
    selection,
    pair.pasal
      .toSorted((x, y) => byNumber(x.num, y.num))
      .map((row) => fromLawPair(row, sides, citations))
  );
};

/** A bill's documents with text as the versions it can be compared at, oldest first. A document
 * is named as `draftVersionName` names it; no amendment goes unrecorded between two of them. */
export const draftVersions = (
  documents: readonly {
    id: string;
    type: string;
    date: string;
    hasText: boolean;
  }[]
) =>
  documents
    .filter((document) => document.hasText)
    .toSorted((x, y) => x.date.localeCompare(y.date))
    .map(
      (document) =>
        ({
          id: document.id,
          label: docTypeLabel(document.type),
          cite: draftVersionName(document),
          date: document.date,
          gap: 0,
        }) satisfies CollectionVersions[number]
    );

const YEAR = 4;

/**
 * Every pasal of a bill's two compared documents, in the pair file's order, each with both
 * columns' text. `pair` is the published comparison of the two, stored older document first
 * (null when both columns are the same document).
 */
export const compareDrafts = (
  versions: CollectionVersions,
  selection: ColumnSelection,
  pair: DraftPair | null
) => {
  const { columns } = selection;

  if (columns === null || pair === null) {
    return comparisonOf(versions, selection, []);
  }

  const sides = sidesOfColumns(columns);

  const yearOf = (side: Side) => {
    const version = versions[columns[sides.indexOf(side)]];

    return version.date?.slice(0, YEAR) ?? version.cite;
  };

  const citations = citationsOf(versions, columns);
  const years = { older: yearOf("older"), newer: yearOf("newer") };

  return comparisonOf(
    versions,
    selection,
    pair.rows.map((row) => fromDraftPair(row, sides, citations, years))
  );
};

const articleNumbers = (text: ReaderText) => {
  const found: { eId: string; num: string }[] = [];

  const visit = (nodes: ReaderText["body"]) => {
    for (const node of nodes) {
      if (
        node.tag === "article" &&
        isPresent(node.num) &&
        isPresent(node.eId)
      ) {
        found.push({ eId: node.eId, num: node.num });
      }

      visit(node.children);
    }
  };

  visit(text.body);

  return found;
};

const placements = (text: ReaderText, missing: string[]) => {
  const placed = articleNumbers(text);
  const after: Record<string, string[]> = {};

  for (const num of missing) {
    const previous = placed.findLast((entry) => byNumber(entry.num, num) < 0);

    if (previous === undefined) {
      continue;
    }

    after[previous.eId] = [...(after[previous.eId] ?? []), num].toSorted(
      byNumber
    );
    placed.splice(placed.indexOf(previous) + 1, 0, {
      eId: previous.eId,
      num,
    });
  }

  return after;
};

/** A comparison read against a law's own text: the pasal it has, and the pasal it lacks with
 * the pasal each goes after. A pasal that has no place at all is dropped. */
export const placeInText = (comparison: Comparison, text: ReaderText) => {
  const present = new Set(articleNumbers(text).map((entry) => entry.num));

  const after = placements(
    text,
    comparison.rows.flatMap((row) => (present.has(row.num) ? [] : [row.num]))
  );

  const placed = new Set(Object.values(after).flat());

  return {
    ...comparison,
    rows: comparison.rows.filter(
      (row) => present.has(row.num) || placed.has(row.num)
    ),
    after,
  } satisfies LawComparison;
};
