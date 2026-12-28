import type { SpanEntry } from "./compare-span.ts";
import { markOf } from "./compared-pasal.ts";
import type { Mark } from "./compared-pasal.ts";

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

const PART_NAME = / \(.+\)$/u;

const cellOf = (row: Extract<SpanEntry, { kind: "changed" }>["row"]) =>
  ({
    num: row.num.replace(PART_NAME, ""),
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
