import { describe, expect, it } from "vitest";

import { scrollsAway } from "./header-follow.ts";

describe(scrollsAway, () => {
  it("keeps the header near the top of the page", () => {
    expect(scrollsAway(40, 10, 56)).toBeFalsy();
  });

  it("hides it while scrolling down past its height", () => {
    expect(scrollsAway(300, 200, 56)).toBeTruthy();
  });

  it("shows it while scrolling up", () => {
    expect(scrollsAway(200, 300, 56)).toBeFalsy();
  });
});
