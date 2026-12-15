import type { AknNode } from "../server/records/reader-text.ts";
import { rowIsNamed } from "./compare-span.ts";
import type { SpanEntry } from "./compare-span.ts";
import { markOf } from "./compared-pasal.ts";
import type { Mark } from "./compared-pasal.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";

/** A pasal in the contents: its number, where its link leads and, in a comparison, how the pasal
 * changed. */
export interface NavCell {
  num: string;
  href: string;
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

const cellsOf = (nodes: AknNode[], anchors: TextOutline["anchors"]) =>
  nodes.flatMap((node) => {
    if (!isPresent(node.num)) {
      return [];
    }

    const eId = node.eId ?? "";
    const alias = Object.hasOwn(anchors, eId) ? anchors[eId] : undefined;

    return [{ num: node.num, href: `#${alias ?? eId}` } satisfies NavCell];
  });

/** The contents of a law's or a draft's own text. */
export const outlineOfText = (text: TextOutline) => {
  const chapters = text.body.filter((node) => node.tag === "chapter");

  return {
    chapters: chapters.map((chapter) => ({
      id: chapter.eId ?? "",
      label: `BAB ${chapter.num ?? ""}`.trim(),
      heading: chapter.heading,
      cells: cellsOf(articlesIn(chapter), text.anchors),
    })),
    loose:
      chapters.length === 0
        ? cellsOf(text.body.flatMap(articlesIn), text.anchors)
        : [],
  } satisfies NavOutline;
};

const cellOf = (row: Extract<SpanEntry, { kind: "changed" }>["row"]) =>
  ({
    num: row.num,
    href: `#pasal-${row.key}`,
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

/**
 * The cells of the changed pasal that a filter by `pasal` asks for, in the order of the list and
 * under no BAB, as the list shows them while the filter is set.
 */
export const narrowedCells = (entries: readonly SpanEntry[], pasal: string) =>
  entries.flatMap((entry) =>
    entry.kind === "changed" && rowIsNamed(entry.row, pasal)
      ? [cellOf(entry.row)]
      : []
  );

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
