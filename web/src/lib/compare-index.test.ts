import { describe, expect, it } from "vitest";

import { indexComparison } from "./compare-index.ts";
import type { CompareCell, CompareRow, LawComparison } from "./compare.ts";

const blank = { state: "text", lines: [] } satisfies CompareCell;

const row = (num: string) =>
  ({
    num,
    key: num,
    mark: "mod",
    note: "",
    cells: [blank, blank],
    merged: [],
  }) satisfies CompareRow;

const comparison = (chosen: string[]) =>
  ({
    versions: [
      { id: "uu_11_2008", label: "Asli", cite: "UU 11/2008", date: null },
      { id: "uu_1_2024", label: "Perubahan", cite: "UU 1/2024", date: null },
    ],
    requested: true,
    unknown: false,
    chosen,
    rows: [row("26"), row("27A")],
    gap: 0,
    after: { pasal_27: ["27A", "99"] },
  }) satisfies LawComparison;

describe(indexComparison, () => {
  it("labels each column with its version's citation, keeping an unknown id as is", () => {
    expect(
      indexComparison(comparison(["uu_1_2024", "uu_0_0000"])).labels
    ).toStrictEqual(["UU 1/2024", "uu_0_0000"]);
  });

  it("tells whether the law's own version is one of the columns", () => {
    expect(
      indexComparison(comparison(["uu_11_2008", "uu_1_2024"])).ownChosen
    ).toBeTruthy();
    expect(indexComparison(comparison(["uu_1_2024"])).ownChosen).toBeFalsy();
  });

  it("finds a row by pasal number and the added rows after an element, skipping unknown numbers", () => {
    const index = indexComparison(comparison(["uu_11_2008", "uu_1_2024"]));

    expect(index.blocks.get("26")?.num).toBe("26");
    expect(index.after.pasal_27?.map((added) => added.num)).toStrictEqual([
      "27A",
    ]);
  });
});
