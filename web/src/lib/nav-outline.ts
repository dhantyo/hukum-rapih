import type { AknNode } from "../server/records/reader-text.ts";
import type { SpanEntry } from "./compare-span.ts";
import type { LawComparison } from "./compare.ts";
import { markOf } from "./compared-pasal.ts";
import type { Mark } from "./compared-pasal.ts";
import { pasalKey } from "./display.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";

/** A pasal in the contents: its number, where its link leads, the element that link leads to and,
 * in a comparison, how the pasal changed. */
export interface NavCell {
  num: string;
  href: string;
  id?: string;
  mark?: Mark;
}

/** A BAB in the contents: `id` is the element its link leads to. */
export interface NavChapter {
  id: string;
  label: string;
  heading?: string;
  cells: NavCell[];
}

/** The contents of a page: its BAB, and the pasal outside any BAB (a law without BAB lists them
 * all here). */
export interface NavOutline {
  chapters: NavChapter[];
  loose: NavCell[];
}

const articlesIn = (root: AknNode) => {
  const found: AknNode[] = [];

  const visit = (node: AknNode) => {
    if (node.tag === "article") {
      found.push(node);
    } else {
      for (const child of node.children) {
        visit(child);
      }
    }
  };

  visit(root);

  return found;
};

const cellsOf = (
  nodes: AknNode[],
  anchors: TextOutline["anchors"],
  comparison: LawComparison | undefined
) => {
  const marks = new Map(
    comparison?.rows.flatMap((row) => {
      const mark = markOf(row.status);

      return mark === undefined ? [] : [[row.num, mark] as const];
    })
  );

  return nodes
    .filter((node) => isPresent(node.num))
    .flatMap((node) => {
      const eId = node.eId ?? "";
      const alias = Object.hasOwn(anchors, eId) ? anchors[eId] : undefined;
      const num = node.num ?? "";

      const inserted = (comparison?.after[eId] ?? []).map(
        (insertedNum) =>
          ({
            num: insertedNum,
            href: `#cmp-pasal-${pasalKey(insertedNum)}`,
            id: `cmp-pasal-${pasalKey(insertedNum)}`,
            mark: marks.get(insertedNum) ?? "ins",
          }) satisfies NavCell
      );

      return [
        {
          num,
          href: `#${alias ?? eId}`,
          id: eId,
          mark: alias === undefined ? undefined : marks.get(num),
        } satisfies NavCell,
        ...inserted,
      ];
    });
};

/**
 * The contents of a law's or a draft's own text. `comparison` marks the pasal it changed and adds
 * the ones it inserts, which the text lacks.
 */
export const outlineOfText = (
  text: TextOutline,
  comparison?: LawComparison
) => {
  const chapters = text.body.filter((node) => node.tag === "chapter");

  return {
    chapters: chapters.map((chapter) => ({
      id: chapter.eId ?? "",
      label: `BAB ${chapter.num ?? ""}`.trim(),
      heading: chapter.heading,
      cells: cellsOf(articlesIn(chapter), text.anchors, comparison),
    })),
    loose:
      chapters.length === 0
        ? cellsOf(text.body.flatMap(articlesIn), text.anchors, comparison)
        : [],
  } satisfies NavOutline;
};

const cellOf = (row: Extract<SpanEntry, { kind: "changed" }>["row"]) =>
  ({
    num: row.num,
    href: `#pasal-${row.key}`,
    id: `pasal-${row.key}`,
    mark: markOf(row.status),
  }) satisfies NavCell;

/**
 * The contents of a comparison: the pasal that changed under the BAB they stand in, and the BAB
 * with none left out. Every link leads to a row or divider the list draws, whether or not it
 * hides the pasal that did not change.
 */
export const outlineOfChanges = (entries: readonly SpanEntry[]) => {
  const chapters: NavChapter[] = [];
  const loose: NavCell[] = [];
  let open: NavChapter | undefined;

  for (const entry of entries) {
    if (entry.kind === "chapter") {
      open = {
        id: entry.id,
        label: entry.title,
        heading: entry.heading,
        cells: [],
      };
    } else if (entry.kind === "changed") {
      if (open === undefined) {
        loose.push(cellOf(entry.row));
      } else {
        open.cells.push(cellOf(entry.row));

        if (open.cells.length === 1) {
          chapters.push(open);
        }
      }
    }
  }

  return { chapters, loose } satisfies NavOutline;
};

/** The pasal numbers of a BAB as a range: "Pasal 5", "Pasal 5–9"; nothing for none. */
export const rangeOf = (cells: readonly NavCell[]) => {
  if (cells.length === 0) {
    return "";
  }

  return cells.length === 1
    ? `Pasal ${cells[0].num}`
    : `Pasal ${cells[0].num}–${cells.at(-1)?.num}`;
};

/** How many pasal of the cells each kind of change touched, for the kinds that touched any. */
export const countsOf = (cells: readonly NavCell[]) => {
  const total: Record<Mark, number> = { mod: 0, ins: 0, del: 0 };

  for (const cell of cells) {
    if (cell.mark !== undefined) {
      total[cell.mark] += 1;
    }
  }

  return (["mod", "ins", "del"] as const).flatMap((mark) =>
    total[mark] > 0 ? [{ mark, count: total[mark] }] : []
  );
};
