import type { LawComparison } from "./compare.ts";
import type { ComparedPasal } from "./compared-pasal.ts";

/** A comparison keyed for placing its rows in the law text. */
export interface CompareIndex {
  ownChosen: boolean;
  blocks: ReadonlyMap<string, ComparedPasal>;
  after: Readonly<Record<string, ComparedPasal[]>>;
}

/** Indexes a comparison by pasal number and by the element its added pasal follow. */
export const indexComparison = (comparison: LawComparison) => {
  const byNumber = new Map(comparison.rows.map((row) => [row.num, row]));

  return {
    ownChosen: comparison.chosen.includes(comparison.versions[0]?.id ?? ""),
    blocks: byNumber,
    after: Object.fromEntries(
      Object.entries(comparison.after).map(([eId, nums]) => [
        eId,
        nums.flatMap((num) => byNumber.get(num) ?? []),
      ])
    ),
  } satisfies CompareIndex;
};
