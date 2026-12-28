import { describe, expect, it } from "vitest";

import { turnAt, turnsWithin } from "./letter-place.ts";

describe(turnsWithin, () => {
  it.each([
    ["keeps groups that all reach the top", [100, 200, 300], 300],
    ["keeps a page without groups", [], 300],
  ])("%s", (_name, reaches, end) => {
    expect(turnsWithin(reaches, end)).toStrictEqual(reaches);
  });

  it("shares the scroll that is left among the last groups, the last at the page's end", () => {
    expect(turnsWithin([100, 200, 300, 600], 240)).toStrictEqual([
      100, 200, 210, 240,
    ]);
  });

  it("shares the whole scroll when no group reaches the top", () => {
    expect(turnsWithin([100, 200], 50)).toStrictEqual([25, 50]);
  });
});

describe(turnAt, () => {
  it.each([
    ["is the first group above the list", 0, 0],
    ["is the group whose turn has just started", 200, 1],
    ["stays with a group until the next turn", 298, 1],
    ["is the last group at the page's end", 300, 2],
  ])("%s", (_name, top, expected) => {
    expect(turnAt([100, 200, 300], top)).toBe(expected);
  });
});
