import { describe, expect, it } from "vitest";

import { topAt } from "./list-place.ts";

const kept = { address: "/peraturan/?jenis=uu", top: 640 };

describe(topAt, () => {
  it.each([
    ["gives the place kept for the same list", kept, kept.address, 640],
    ["ignores the place of another list", kept, "/peraturan/", undefined],
    ["has none for a new entry", undefined, kept.address, undefined],
  ])("%s", (_case, place, address, top) => {
    expect(topAt(place, address)).toBe(top);
  });
});
