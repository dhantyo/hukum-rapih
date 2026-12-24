import { describe, expect, it } from "vitest";

import { savedPlace } from "./reading-place-memory.ts";

describe(savedPlace, () => {
  const saved = {
    "3": { path: "/uu/4/2009/", id: "chp_VII__art_60B-c", top: -120 },
    "4": { path: "/uu/11/2020/", id: "chp_III__art_18", top: 80 },
  };

  it("finds the place of this history entry on this page", () => {
    expect(savedPlace(saved, 3, "/uu/4/2009/")).toStrictEqual(saved["3"]);
  });

  it.each([
    ["another page at that entry", 3, "/uu/1/1974/"],
    ["an entry with no place", 5, "/uu/4/2009/"],
    ["no entry", undefined, "/uu/4/2009/"],
  ])("is none for %s", (_name, depth, path) => {
    expect(savedPlace(saved, depth, path)).toBeUndefined();
  });
});
