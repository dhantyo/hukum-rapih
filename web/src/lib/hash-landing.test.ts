import { describe, expect, it } from "vitest";

import { placeFor, shiftToHold } from "./hash-landing.ts";

describe(placeFor, () => {
  it("centres a target that fits in the room under the header", () => {
    expect(placeFor(200, 800, 56, 16)).toBe(356);
  });

  it("starts a target taller than the room just below the header", () => {
    expect(placeFor(2000, 800, 56, 16)).toBe(72);
  });
});

describe(shiftToHold, () => {
  it("scrolls by how far a skipped box moved the target from its place", () => {
    expect(shiftToHold(3760, 16)).toBe(3744);
    expect(shiftToHold(-40, 16)).toBe(-56);
  });

  it.each([
    [16.5, 0],
    [15.5, 0],
    [16.6, 0.6],
    [15.4, -0.6],
  ])(
    "treats a target at %d px as a shift of %d only past half a pixel",
    (top, shift) => {
      expect(shiftToHold(top, 16)).toBeCloseTo(shift, 5);
    }
  );
});
