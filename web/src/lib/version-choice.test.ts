import { describe, expect, it } from "vitest";

import { chooseVersion, idsOfPoints } from "./version-choice.ts";

const order = ["a", "b", "c", "d", "e"];

describe(chooseVersion, () => {
  it("changes the side that is nearer on the time axis", () => {
    expect(chooseVersion(order, ["a", "e"], "b")).toStrictEqual(["b", "e"]);
    expect(chooseVersion(order, ["a", "e"], "d")).toStrictEqual(["a", "d"]);
  });

  it("changes the right side when both are as near", () => {
    expect(chooseVersion(order, ["a", "e"], "c")).toStrictEqual(["a", "c"]);
  });

  it("keeps the order of the sides when the left one is the newer", () => {
    expect(chooseVersion(order, ["e", "a"], "d")).toStrictEqual(["d", "a"]);
    expect(chooseVersion(order, ["e", "a"], "b")).toStrictEqual(["e", "b"]);
  });

  it("changes the end that a click past it is nearer to", () => {
    expect(chooseVersion(order, ["b", "c"], "e")).toStrictEqual(["b", "e"]);
    expect(chooseVersion(order, ["c", "d"], "a")).toStrictEqual(["a", "d"]);
  });

  it("changes nothing for a chosen or an unknown version", () => {
    expect(chooseVersion(order, ["a", "e"], "a")).toStrictEqual(["a", "e"]);
    expect(chooseVersion(order, ["a", "e"], "z")).toStrictEqual(["a", "e"]);
  });
});

describe(idsOfPoints, () => {
  it("gives the nth point with text the nth version and a point without text none", () => {
    const points = [
      { missing: false },
      { missing: true },
      { missing: true },
      { missing: false },
      { missing: false },
    ];

    const versions = [
      { id: "uu_19_2003" },
      { id: "uu_1_2025" },
      { id: "uu_16_2025" },
    ];

    expect(idsOfPoints(points, versions)).toStrictEqual([
      "uu_19_2003",
      undefined,
      undefined,
      "uu_1_2025",
      "uu_16_2025",
    ]);
  });
});
