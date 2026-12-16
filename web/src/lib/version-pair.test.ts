import { describe, expect, it } from "vitest";

import type { StripVersion } from "./document-view.ts";
import {
  chosenPair,
  columnOptions,
  COMPARE_LABEL,
  originalLink,
  pairAfterPick,
} from "./version-pair.ts";

const point = (
  id: string | undefined,
  here = false,
  missing = id === undefined
) =>
  ({
    label: id ?? "Perubahan",
    date: null,
    missing,
    here,
    id,
  }) satisfies StripVersion;

const href = ([a, b]: readonly [string, string]) =>
  `/x/bandingkan/?v=${a},${b}`;

describe(originalLink, () => {
  it.each([
    ["a later version", [point("a"), point("b"), point("c", true)], "a,c"],
    ["a middle version", [point("a"), point("b", true), point("c")], "a,b"],
    [
      "a version after a first one with no text",
      [point(undefined), point("b"), point("c", true)],
      "b,c",
    ],
  ])(
    "compares %s with the oldest version that has text, older first",
    (_name, points, v) => {
      expect(originalLink(points, href)).toStrictEqual({
        href: `/x/bandingkan/?v=${v}`,
        label: COMPARE_LABEL,
      });
    }
  );

  it("offers the original no link, since it cannot be compared with itself", () => {
    expect(originalLink([point("a", true), point("b")], href)).toBeUndefined();
    expect(
      originalLink([point(undefined), point("b", true), point("c")], href)
    ).toBeUndefined();
  });

  it("offers nothing to a page whose own version cannot be compared", () => {
    expect(originalLink([point("a"), point("b")], href)).toBeUndefined();
    expect(
      originalLink([point("a"), point(undefined, true, false)], href)
    ).toBeUndefined();
  });
});

describe(pairAfterPick, () => {
  const order = ["a", "b", "c", "d", "e"];

  it("changes the column that was picked and keeps the other", () => {
    expect(pairAfterPick(order, ["a", "e"], 0, "b")).toStrictEqual(["b", "e"]);
    expect(pairAfterPick(order, ["a", "e"], 1, "d")).toStrictEqual(["a", "d"]);
  });

  it("keeps the older version on the left: a later one for the left swaps the pair", () => {
    expect(pairAfterPick(order, ["a", "c"], 0, "e")).toStrictEqual(["c", "e"]);
  });

  it("keeps the older version on the left: an earlier one for the right swaps the pair", () => {
    expect(pairAfterPick(order, ["c", "e"], 1, "a")).toStrictEqual(["a", "c"]);
  });

  it("keeps the direction of a pair the reader swapped", () => {
    expect(pairAfterPick(order, ["e", "c"], 0, "d")).toStrictEqual(["d", "c"]);
    expect(pairAfterPick(order, ["e", "c"], 0, "a")).toStrictEqual(["c", "a"]);
  });

  it("exchanges the columns when the picked version is the other column's", () => {
    expect(pairAfterPick(order, ["a", "c"], 0, "c")).toStrictEqual(["c", "a"]);
    expect(pairAfterPick(order, ["a", "c"], 1, "a")).toStrictEqual(["c", "a"]);
  });
});

describe(columnOptions, () => {
  const versions = [
    { id: "a", label: "Teks asli (2009)", cite: "A", date: "2009-01-12" },
    { id: "c", label: "UU 2/2025", cite: "C", date: "2025-03-19" },
  ];

  it("lists every version of the strip, naming a missing one with its reason and never leaving it out", () => {
    const points = [point("a"), point(undefined), point("c")];

    expect(columnOptions(points, versions)).toStrictEqual([
      { value: "a", name: "Teks asli (2009) · 12 Januari 2009" },
      { value: "none:1", name: "Perubahan", reason: "belum tersedia" },
      { value: "c", name: "UU 2/2025 · 19 Maret 2025" },
    ]);
  });

  it("says a version with text that the comparison lacks is not compared", () => {
    const points = [point("a"), point(undefined, false, false)];

    expect(columnOptions(points, versions)[1]).toMatchObject({
      reason: "tidak dibandingkan",
    });
  });
});

describe(chosenPair, () => {
  it("is the two versions shown, or nothing when no comparison is", () => {
    expect(chosenPair({ chosen: ["a", "b"] })).toStrictEqual(["a", "b"]);
    expect(chosenPair({ chosen: [] })).toBeUndefined();
    expect(chosenPair(undefined)).toBeUndefined();
  });
});
