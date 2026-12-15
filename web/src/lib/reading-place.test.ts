import { describe, expect, it } from "vitest";

import { hereOf, placeAfter } from "./reading-place.ts";

const targets = {
  chapters: new Set(["chp_I", "chp_II"]),
  owner: new Map([
    ["chp_I__art_1", "chp_I"],
    ["chp_I__art_2", "chp_I"],
    ["chp_II__art_3", "chp_II"],
    ["art_9", undefined],
  ]),
};

describe(placeAfter, () => {
  it("takes the last target to enter as the place", () => {
    expect(
      placeAfter({}, ["chp_I__art_1", "chp_I__art_2"], targets)
    ).toStrictEqual({ chapter: "chp_I", pasal: "chp_I__art_2" });
  });

  it("lets a BAB heading change the BAB and keep the pasal", () => {
    expect(
      placeAfter(
        { chapter: "chp_I", pasal: "chp_I__art_2" },
        ["chp_II"],
        targets
      )
    ).toStrictEqual({ chapter: "chp_II", pasal: "chp_I__art_2" });
  });

  it("takes the BAB from a pasal that names one, so a far jump lands in the right BAB", () => {
    expect(
      placeAfter({ chapter: "chp_I" }, ["chp_II__art_3"], targets)
    ).toStrictEqual({ chapter: "chp_II", pasal: "chp_II__art_3" });
  });

  it("keeps the BAB when the pasal names none", () => {
    expect(placeAfter({ chapter: "chp_II" }, ["art_9"], targets)).toStrictEqual(
      { chapter: "chp_II", pasal: "art_9" }
    );
  });

  it("leaves the place alone for an id it does not follow", () => {
    const now = { chapter: "chp_I", pasal: "chp_I__art_1" };

    expect(placeAfter(now, ["somewhere-else"], targets)).toStrictEqual(now);
  });
});

describe(hereOf, () => {
  it("names the BAB and the pasal being read and nothing else", () => {
    expect(hereOf({ chapter: "chp_I", pasal: "chp_I__art_2" })).toStrictEqual({
      chp_I: true,
      chp_I__art_2: true,
    });
    expect(hereOf({ pasal: "art_9" })).toStrictEqual({ art_9: true });
    expect(hereOf({})).toStrictEqual({});
  });
});
