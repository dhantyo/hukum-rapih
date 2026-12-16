import { describe, expect, it } from "vitest";

import { LOADING_THROTTLE_MS, scaleOf, wasShown } from "./loading-phase.ts";

describe(wasShown, () => {
  it("is false for a wait shorter than the throttle and true from it on", () => {
    expect(wasShown(1000, 1000 + LOADING_THROTTLE_MS - 1)).toBeFalsy();
    expect(wasShown(1000, 1000 + LOADING_THROTTLE_MS)).toBeTruthy();
  });
});

describe(scaleOf, () => {
  it("reads the x scale of a matrix and 1 of none", () => {
    expect(scaleOf("matrix(0.5, 0, 0, 1, 0, 0)")).toBe(0.5);
    expect(scaleOf("none")).toBe(1);
  });
});
