import { describe, expect, it } from "vitest";

import { contentBlockSize } from "./fold-sizes.ts";

describe(contentBlockSize, () => {
  it("leaves the content box of a border box", () => {
    expect(contentBlockSize(120, 16, 4)).toBe(100);
  });

  it("is never negative", () => {
    expect(contentBlockSize(10, 16, 4)).toBe(0);
  });
});
