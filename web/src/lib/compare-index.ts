import type { CompareRow, LawComparison } from "./compare.ts";

/** A comparison keyed for placing its rows in the law text. */
export interface CompareIndex {
  labels: string[];
  ownChosen: boolean;
  blocks: ReadonlyMap<string, CompareRow>;
  after: Readonly<Record<string, CompareRow[]>>;
}

/** Indexes a comparison by pasal number and by the element its added pasal follow. */
export const indexComparison = (comparison: LawComparison) => {
  const byNumber = new Map(comparison.rows.map((row) => [row.num, row]));

  return {
    labels: comparison.chosen.map(
      (id) => comparison.versions.find((entry) => entry.id === id)?.cite ?? id
    ),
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
