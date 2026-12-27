import { describe, expect, it } from "vitest";

import { currentFirst, mergeByWeight, pagefindFilters } from "./pagefind.ts";

describe(pagefindFilters, () => {
  it("passes each selected value as a one-value list", () => {
    expect(
      pagefindFilters({ jenis: "ruu", tahun: "2026", status: "berlaku" })
    ).toStrictEqual({ jenis: ["ruu"], tahun: ["2026"], status: ["berlaku"] });
  });

  it("leaves out a filter that is not set", () => {
    expect(
      pagefindFilters({ jenis: "uu", tahun: "", status: "" })
    ).toStrictEqual({ jenis: ["uu"] });
    expect(pagefindFilters({ jenis: "", tahun: "", status: "" })).toStrictEqual(
      {}
    );
  });
});

const hits = (...ids: string[]) =>
  ids.map((id) => ({
    id,
    score: 1,
    data: async () => await Promise.resolve({ url: id, excerpt: "", meta: {} }),
  }));

describe(mergeByWeight, () => {
  it("puts a record with more of the words first, then one with a rarer word", () => {
    const merged = mergeByWeight(
      [hits("common", "both", "other"), hits("both", "rare")],
      new Set(["common", "both", "other", "rare"])
    );

    expect(merged.map(({ id }) => id)).toStrictEqual([
      "both",
      "rare",
      "common",
      "other",
    ]);
  });

  it("puts a law in force before one that is not when both have the words", () => {
    const merged = mergeByWeight(
      [hits("repealed", "current")],
      new Set(["current"])
    );

    expect(merged.map(({ id }) => id)).toStrictEqual(["current", "repealed"]);
  });

  it("puts the better score first when the words are the same", () => {
    const [weak, strong] = hits("weak", "strong");

    const merged = mergeByWeight(
      [[weak, { ...strong, score: 5 }]],
      new Set(["weak", "strong"])
    );

    expect(merged.map(({ id }) => id)).toStrictEqual(["strong", "weak"]);
  });

  it("gives nothing for words that nothing has", () => {
    expect(mergeByWeight([[], []], new Set())).toStrictEqual([]);
  });
});

describe(currentFirst, () => {
  it("moves what is in force up and keeps the order of each part", () => {
    const sorted = currentFirst(
      hits("old", "new", "older", "newer"),
      new Set(["new", "newer"])
    );

    expect(sorted.map(({ id }) => id)).toStrictEqual([
      "new",
      "newer",
      "old",
      "older",
    ]);
  });
});
