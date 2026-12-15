import { describe, expect, it } from "vitest";

import { step } from "./bar-scroll.ts";
import type { HeaderMode, HeaderScrollState } from "./bar-scroll.ts";

const HEIGHT = 60;

const modesAfterEach = (from: HeaderMode, tops: number[]) => {
  let state: HeaderScrollState = {
    mode: from,
    last: tops[0] ?? 0,
    anchor: tops[0] ?? 0,
  };

  return tops.slice(1).map((top) => {
    state = step(state, top, HEIGHT);

    return state.mode;
  });
};

describe("header following the scroll", () => {
  it("scrolls away in its place at the top of the page, then stays hidden", () => {
    expect(modesAfterEach("free", [0, 20, 40, 60, 500])).toStrictEqual([
      "free",
      "free",
      "hidden",
      "hidden",
    ]);
  });

  it("comes back only after scrolling up past the reveal threshold", () => {
    expect(
      modesAfterEach("hidden", [2000, 1980, 1953, 1952, 1800])
    ).toStrictEqual(["hidden", "hidden", "pinned", "pinned"]);
  });

  it("ignores tiny downward bounces while pinned and hides past the hide threshold", () => {
    expect(
      modesAfterEach("pinned", [1000, 1015, 1005, 1015, 1016])
    ).toStrictEqual(["pinned", "pinned", "pinned", "hidden"]);
  });

  it("comes back after a jump into the page while still in its place", () => {
    expect(
      step({ mode: "free", last: 3000, anchor: 3000 }, 2990, HEIGHT).mode
    ).toBe("pinned");
  });

  it("sits in its place at the top of the page", () => {
    expect(step({ mode: "pinned", last: 30, anchor: 30 }, 0, HEIGHT).mode).toBe(
      "free"
    );
    expect(
      step({ mode: "hidden", last: 30, anchor: 30 }, -5, HEIGHT).mode
    ).toBe("free");
    expect(step({ mode: "free", last: 40, anchor: 40 }, 10, HEIGHT).mode).toBe(
      "free"
    );
  });
});
