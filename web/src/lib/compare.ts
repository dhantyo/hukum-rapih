import * as v from "valibot";

import type { ReaderText } from "../server/records/reader-text.ts";
import type { Change } from "./change.ts";
import type { DiffLine, DiffPart } from "./diff-line.ts";
import { pasalKey } from "./display.ts";
import type {
  CollectionVersions,
  PairPasal,
  PasalState,
  VersionPair,
} from "./pair-records.ts";
import { compareRequest } from "./schemas.ts";
import { isPresent } from "./text.ts";

/**
 * How a piece of a changed ayat is shown. `same`, `ins`, `del` and `mod` are a `Change`; a
 * reworded stretch is two `mod` pieces, one for the `old` side and one for the `new`. Two more
 * kinds are not changes but shown on their own: `repealed` is the newer text of a line that now
 * reads "Dihapus." (set apart from struck text), and `gap` stands in the column that has no
 * counterpart for a line its neighbour has.
 */
export type Piece =
  | { kind: "same" | "ins" | "del" | "repealed" | "gap"; value: string }
  | { kind: "mod"; side: "old" | "new"; value: string };

/** One ayat, huruf or angka as one column shows it. */
export interface CompareLine {
  kind: Change;
  indent: number;
  num?: string;
  pieces: Piece[];
}

/** One pasal in one column: how it stands in that version and the lines it shows. A column
 * with no text for the pasal still has a blank line for each line its neighbour has, so two
 * columns stay level. */
export interface CompareCell {
  state: PasalState;
  lines: CompareLine[];
}

/** What happened to a pasal: a `Change` other than `same`, since only a changed pasal is listed. */
export type Mark = Exclude<Change, "same">;

export interface CompareRow {
  num: string;
  key: string;
  /** What happened to the pasal between the oldest and the newest of the columns. */
  mark: Mark;
  /** Where a column has no text for the pasal, and why. */
  note: string;
  /** The left and the right column. The lines of both sides are paired by number first, so line
   * `i` of one cell sits beside line `i` of the other. */
  cells: [CompareCell, CompareCell];
  /** Both sides merged into one run of lines, for a place too narrow for two columns. */
  merged: CompareLine[];
}

export interface VersionChoice {
  id: string;
  label: string;
  cite: string;
  date: string | null;
}

export interface Comparison {
  versions: VersionChoice[];
  /** The address asked for a comparison (`?v`), whether or not it could be shown. */
  requested: boolean;
  /** The address named a version the collection does not have. */
  unknown: boolean;
  /** Ids of the two columns, left to right; empty unless a comparison is shown. */
  chosen: string[];
  /** The pasal that differ between the two columns, in number order. */
  rows: CompareRow[];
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

/** The versions of the left and the right column, as indexes into the versions. */
export type Columns = readonly [left: number, right: number];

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
const REPEALED = /^dihapus\.?$/iu;
const NUMBER = /^(?<digits>\d+)(?<suffix>[A-Za-z]*)$/u;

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

const textOf = (line: DiffLine, side: "a" | "b") =>
  line.parts
    .filter((part) => !(side === "a" ? part.added : part.removed))
    .map((part) => part.value)
    .join("");

const pieces = (parts: DiffPart[]) => {
  const out: Piece[] = [];

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const next = parts[index + 1];

    if (part.removed && next?.added) {
      out.push(
        { kind: "mod", side: "old", value: part.value },
        { kind: "mod", side: "new", value: next.value }
      );
      index += 1;
    } else if (part.added) {
      out.push({ kind: "ins", value: part.value });
    } else if (part.removed) {
      out.push({ kind: "del", value: part.value });
    } else {
      out.push({ kind: "same", value: part.value });
    }
  }

  return out;
};

const whole = (kind: Exclude<Piece["kind"], "mod">, value: string) =>
  [{ kind, value }] satisfies Piece[];

const unpaired: Piece[] = [{ kind: "gap", value: "" }];

const isRepealed = (line: DiffLine, side: "a" | "b") =>
  line[side] !== undefined && REPEALED.test(textOf(line, side).trim());

const wordSides = (row: DiffLine) => {
  const all = pieces(row.parts);

  return {
    old: all.filter(
      (piece) =>
        piece.kind !== "ins" && !(piece.kind === "mod" && piece.side === "new")
    ),
    current: all.filter(
      (piece) =>
        piece.kind !== "del" && !(piece.kind === "mod" && piece.side === "old")
    ),
    merged: all,
  };
};

const repealedSides = (row: DiffLine, gap: Piece[]) => {
  const before = row.a ? whole("del", textOf(row, "a")) : gap;
  const current = whole("repealed", textOf(row, "b"));

  return {
    old: before,
    current,
    merged: [...(row.a ? [...before, ...whole("same", " ")] : []), ...current],
  };
};

const sidesOf = (row: DiffLine, gap: Piece[]) => {
  if (isRepealed(row, "b") && !isRepealed(row, "a")) {
    return repealedSides(row, gap);
  }

  if (row.kind === "same") {
    const same = whole("same", textOf(row, "b"));

    return {
      old: whole("same", textOf(row, "a")),
      current: same,
      merged: same,
    };
  }

  if (row.kind === "ins") {
    const added = whole("ins", textOf(row, "b"));

    return { old: gap, current: added, merged: added };
  }

  if (row.kind === "del") {
    const removed = whole("del", textOf(row, "a"));

    return { old: removed, current: gap, merged: removed };
  }

  return wordSides(row);
};

type PairRow = PairPasal;

type Side = "older" | "newer";

const linesOf = (link: PairRow) => link.numbered ?? link.lines;

const sideLines = (link: PairRow, side: Side) => {
  const bothSides = link.before === "text" && link.after === "text";

  return linesOf(link).map((row) => {
    const place = row.b ?? row.a;
    const sides = sidesOf(row, bothSides ? unpaired : []);

    return {
      kind: row.kind,
      indent: place?.indent ?? 0,
      num: (side === "older" ? row.a : row.b)?.num,
      pieces: side === "older" ? sides.old : sides.current,
    } satisfies CompareLine;
  });
};

const mergedLines = (link: PairRow) =>
  linesOf(link).map((row) => {
    const place = row.b ?? row.a;

    return {
      kind: row.kind,
      indent: place?.indent ?? 0,
      num: place?.num,
      pieces: sidesOf(row, []).merged,
    } satisfies CompareLine;
  });

const absence = (state: PasalState, older: boolean) => {
  if (state === "unreadable") {
    return "teks belum terbaca dari PDF";
  }

  if (state === "deleted") {
    return "pasal ini dihapus";
  }

  if (state === "absent") {
    return older ? "pasal ini belum ada" : "pasal ini tidak ada";
  }

  return "";
};

const markOf = (older: PasalState, newer: PasalState) => {
  if (older !== "text" && newer === "text") {
    return "ins" satisfies Mark;
  }

  return newer === "deleted" && older !== "deleted"
    ? ("del" satisfies Mark)
    : ("mod" satisfies Mark);
};

const stateOf = (row: PairPasal, side: Side) =>
  side === "older" ? row.before : row.after;

const cellOf = (row: PairPasal, side: Side) =>
  ({
    state: stateOf(row, side),
    lines: sideLines(row, side),
  }) satisfies CompareCell;

const rowOf = (
  row: PairPasal,
  columns: Columns,
  versions: CollectionVersions
) => {
  const [left, right]: [Side, Side] =
    columns[0] < columns[1] ? ["older", "newer"] : ["newer", "older"];

  const cells: [CompareCell, CompareCell] = [
    cellOf(row, left),
    cellOf(row, right),
  ];

  const compared: CompareRow = {
    num: row.num,
    key: pasalKey(row.num),
    mark: markOf(row.before, row.after),
    note: cells
      .flatMap((cell, index) => {
        const reason = absence(
          cell.state,
          (index === 0 ? left : right) === "older"
        );

        return reason === ""
          ? []
          : [`${versions[columns[index]].cite}: ${reason}`];
      })
      .join(" · "),
    cells,
    merged: mergedLines(row),
  };

  return compared;
};

const choiceOf = ({ id, label, cite, date }: CollectionVersions[number]) => ({
  id,
  label,
  cite,
  date,
});

/**
 * The pasal that differ between the two columns, each with both columns' text. `pair` is the
 * published comparison of the two, stored older version first (null when both columns are the
 * same version).
 */
export const compareColumns = (
  versions: CollectionVersions,
  selection: ColumnSelection,
  pair: VersionPair | null
) => {
  const { columns } = selection;

  return {
    versions: versions.map(choiceOf),
    requested: selection.requested,
    unknown: selection.unknown,
    chosen:
      columns === null ? [] : columns.map((column) => versions[column].id),
    rows:
      columns === null || pair === null
        ? []
        : pair.pasal
            .toSorted((x, y) => byNumber(x.num, y.num))
            .map((row) => rowOf(row, columns, versions)),
    gap:
      columns === null
        ? 0
        : versions
            .slice(Math.min(...columns) + 1, Math.max(...columns) + 1)
            .reduce((total, version) => total + version.gap, 0),
  } satisfies Comparison;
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
