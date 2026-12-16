import { describe, expect, it } from "vitest";

import { chapterAt } from "./reading-place.ts";

const chapters = ["chp_I", "chp_II", "chp_III"];

describe(chapterAt, () => {
  it.each([
    ["is the last BAB above the line", ["chp_I", "chp_II"], "chp_II"],
    ["goes by document order, not entry order", ["chp_II", "chp_I"], "chp_II"],
    ["is none before the first BAB", [], undefined],
    [
      "ignores an id that is not a BAB of the page",
      ["chp_I", "chp_IX"],
      "chp_I",
    ],
  ])("%s", (_name, above, expected) => {
    expect(chapterAt(chapters, new Set(above))).toBe(expected);
  });
});
