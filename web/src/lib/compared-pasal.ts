import type { Change } from "./change.ts";
import type { DiffLine, DiffPart } from "./diff-line.ts";
import { pasalKey } from "./display.ts";
import type { DraftPairRow, PairPasal, PasalState } from "./pair-records.ts";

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

/** Where the counterpart of a line lives when it is elsewhere ("see pasal X"): the pasal's label
 * and the version it is in, and the anchor of its row. */
export interface LineRef {
  label: string;
  version: string;
  anchor: string;
}

/** One ayat, huruf or angka as one column shows it. `renumbered` is set on the line of the older
 * column whose number is not the one the newer column gives it; `ref` on a line whose
 * counterpart is elsewhere. */
export interface CompareLine {
  kind: Change;
  indent: number;
  num?: string;
  renumbered?: boolean;
  ref?: LineRef;
  pieces: Piece[];
}

/** One pasal in one column: how it stands in that version, what that version calls it (`label`,
 * when the record gives one) and the lines it shows. A column with no text for the pasal still
 * has a blank line for each line its neighbour has, so two columns stay level. */
export interface CompareCell {
  state: PasalState;
  label?: string;
  /** The label is the older version's, and the other column gives the pasal another number. */
  renumbered?: boolean;
  lines: CompareLine[];
}

/** What happened to a pasal: a `Change` other than `same`, since only a changed pasal is marked. */
export type Mark = Exclude<Change, "same">;

export const markOf = (status: Change) =>
  status === "same" ? undefined : (status satisfies Mark);

/**
 * One pasal of a comparison of two versions, as the two columns draw it: how it changed, its
 * cell in each column and a merged run of both for a place too narrow for two columns. A law's
 * pair lists only the pasal that changed; a bill's lists every pasal, so its `status` can be
 * `same`, and it can say the pasal was renumbered, moved, or matched with low similarity.
 */
export interface ComparedPasal {
  num: string;
  /** The pasal as the newer document that has it prints it ("Pasal 7"; a bill's rows only). */
  label?: string;
  key: string;
  /** Where the pasal's text is in the document that has it (a bill's rows only). */
  eId?: string;
  /** What happened to the pasal between the older and the newer of the columns. */
  status: Change;
  /** Where a column has no text for the pasal, and why. */
  note: string;
  renumbered?: boolean;
  moved?: boolean;
  weak?: boolean;
  /** The chapter the pasal opens, when the record names one. */
  chapter?: string;
  /** The left and the right column. Line `i` of one cell sits beside line `i` of the other: a
   * law's lines are paired by number, a bill's come paired by content from the pipeline. */
  cells: [CompareCell, CompareCell];
  /** Both sides merged into one run of lines, for a place too narrow for two columns. */
  merged: CompareLine[];
}

/** The versions of the left and the right column, as indexes into the versions. */
export type Columns = readonly [left: number, right: number];

/** A version a comparison can show, named as its pickers and notes name it. */
export interface VersionChoice {
  id: string;
  label: string;
  cite: string;
  date: string | null;
}

const REPEALED = /^dihapus\.?$/iu;

export type Side = "older" | "newer";

/** The two sides of the columns: which of the left and the right holds the older version. */
export const sidesOfColumns = (columns: Columns) =>
  (columns[0] < columns[1]
    ? ["older", "newer"]
    : ["newer", "older"]) satisfies [Side, Side];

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

/** A published line: the diff of one ayat, with a pointer to its counterpart elsewhere when the
 * record gives one (a bill's pair file does). */
export type PublishedLine = DiffLine & { ref?: LineRef };

const cellLines = (
  lines: readonly PublishedLine[],
  side: Side,
  bothSides: boolean
) =>
  lines.map((row) => {
    const place = row.b ?? row.a;
    const sides = sidesOf(row, bothSides ? unpaired : []);
    const own = side === "older" ? row.a : row.b;
    const alone = row.kind === (side === "older" ? "del" : "ins");

    return {
      kind: row.kind,
      indent: place?.indent ?? 0,
      num: own?.num,
      ...(alone && row.ref !== undefined && { ref: row.ref }),
      pieces: side === "older" ? sides.old : sides.current,
    } satisfies CompareLine;
  });

const mergedLines = (lines: readonly PublishedLine[]) =>
  lines.map((row) => {
    const place = row.b ?? row.a;

    return {
      kind: row.kind,
      indent: place?.indent ?? 0,
      num: place?.num,
      ...(row.ref !== undefined && { ref: row.ref }),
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

const noteOf = (
  cells: readonly CompareCell[],
  sides: readonly Side[],
  citations: readonly string[]
) =>
  cells
    .flatMap((cell, index) => {
      const reason = absence(cell.state, sides[index] === "older");

      return reason === "" ? [] : [`${citations[index]}: ${reason}`];
    })
    .join(" · ");

const lawStatus = (older: PasalState, newer: PasalState) => {
  if (older !== "text" && newer === "text") {
    return "ins" satisfies Change;
  }

  return newer === "deleted" && older !== "deleted"
    ? ("del" satisfies Change)
    : ("mod" satisfies Change);
};

const linesOf = (pasal: PairPasal) => pasal.numbered ?? pasal.lines;

const columnsOf = (
  lines: readonly PublishedLine[],
  sides: readonly [Side, Side],
  citations: readonly [string, string],
  cellOf: (side: Side) => CompareCell
) => {
  const cells: [CompareCell, CompareCell] = [
    cellOf(sides[0]),
    cellOf(sides[1]),
  ];

  return {
    cells,
    note: noteOf(cells, sides, citations),
    merged: mergedLines(lines),
  };
};

/**
 * A pasal that differs between two versions of a law, from its published pair, in the order of
 * the two columns (`sides`, which one is older) and with `citations` as the columns' versions
 * are cited. A law pair lists only the pasal that changed, paired by number.
 */
export const fromLawPair = (
  pasal: PairPasal,
  sides: readonly [Side, Side],
  citations: readonly [string, string]
) => {
  const bothSides = pasal.before === "text" && pasal.after === "text";
  const lines = linesOf(pasal);

  const cellOf = (side: Side) =>
    ({
      state: side === "older" ? pasal.before : pasal.after,
      lines: cellLines(lines, side, bothSides),
    }) satisfies CompareCell;

  return {
    num: pasal.num,
    key: pasalKey(pasal.num),
    status: lawStatus(pasal.before, pasal.after),
    ...columnsOf(lines, sides, citations, cellOf),
  } satisfies ComparedPasal;
};

const ANCHOR_SIDE = /^[ab]-/u;

const LABEL = /^pasal\s+(?<num>.+)$/iu;

const numberOf = (label: string) => LABEL.exec(label)?.groups?.num ?? label;

/** The numbers the columns give a pasal: each column's label of a bill's row, and `num`. */
export const numbersOf = (row: ComparedPasal) => [
  row.num,
  ...row.cells.flatMap(({ label }) =>
    label === undefined ? [] : [numberOf(label)]
  ),
];

/** The years of the older and the newer document of a bill's pair, which say which version a
 * pointer to a counterpart elsewhere ("≈ Pasal 7 (2026)") is in. */
export type PairYears = Record<Side, string>;

const draftLines = (row: DraftPairRow, years: PairYears) =>
  row.lines.map(({ ref, ...line }) =>
    ref === undefined
      ? line
      : {
          ...line,
          ref: {
            label: ref.label,
            anchor: ref.anchor,
            version: years[ref.side === "a" ? "older" : "newer"],
          },
        }
  );

const numberChanged = (line: PublishedLine) =>
  line.a?.num !== undefined &&
  line.b?.num !== undefined &&
  line.a.num !== line.b.num;

/**
 * A pasal of a bill's pair, in the order of the two columns (`sides`, which one is older). A bill
 * pair lists every pasal of both documents, already paired by content, so the pasal may be
 * `same`; a pasal one document lacks has the other's text and a note on the column that lacks it.
 */
export const fromDraftPair = (
  row: DraftPairRow,
  sides: readonly [Side, Side],
  citations: readonly [string, string],
  years: PairYears
) => {
  const lines = draftLines(row, years);
  const label = (row.b ?? row.a)?.label;
  const bothSides = row.a !== undefined && row.b !== undefined;

  const cellOf = (side: Side) => {
    const own = side === "older" ? row.a : row.b;

    return {
      state: own === undefined ? "absent" : "text",
      label: own?.label,
      ...(side === "older" &&
        row.renumbered &&
        row.a?.label !== row.b?.label && { renumbered: true }),
      lines: cellLines(lines, side, bothSides).map((line, index) =>
        side === "older" && numberChanged(lines[index])
          ? { ...line, renumbered: true }
          : line
      ),
    } satisfies CompareCell;
  };

  return {
    num: numberOf(label ?? row.anchor),
    label,
    key: row.anchor,
    eId: row.anchor.replace(ANCHOR_SIDE, ""),
    status: row.status,
    renumbered: row.renumbered,
    moved: row.moved,
    weak: row.weak,
    chapter: row.chapter,
    ...columnsOf(lines, sides, citations, cellOf),
  } satisfies ComparedPasal;
};
