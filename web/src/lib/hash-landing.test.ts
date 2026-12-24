import { describe, expect, it } from "vitest";

import { placeFor, repeatedHash, shiftToHold } from "./hash-landing.ts";

describe(placeFor, () => {
  const window = { room: 800, header: 56, margin: 16, line: 600 };

  it("centres a target that fits in the room under the header", () => {
    expect(placeFor(200, window)).toBe(356);
  });

  it("starts a target taller than the room just below the header", () => {
    expect(placeFor(2000, window)).toBe(72);
  });

  it("lifts a short target that centring would put at or below the reading line above it", () => {
    expect(placeFor(100, { ...window, line: 300 })).toBe(299);
  });

  it("keeps a target below the header when the line is above the margin", () => {
    expect(placeFor(100, { ...window, line: 60 })).toBe(72);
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

describe(repeatedHash, () => {
  const here = "https://example.org/uu/11/2008/#pasal-27";

  it("names the target of a link to the hash the page is at", () => {
    expect(repeatedHash("#pasal-27", here)).toBe("pasal-27");
    expect(repeatedHash("/uu/11/2008/#pasal-27", here)).toBe("pasal-27");
  });

  it("decodes the id", () => {
    expect(
      repeatedHash(
        "#pasal-6%3Aayat-1",
        "https://example.org/uu/1/2024/#pasal-6%3Aayat-1"
      )
    ).toBe("pasal-6:ayat-1");
  });

  it.each([
    ["another hash", "#pasal-28"],
    ["another page with that hash", "/uu/1/2024/#pasal-27"],
    ["the same page with a query", "?v=a,b#pasal-27"],
    ["no hash", "/uu/11/2008/"],
    ["an empty hash", "#"],
  ])("is none for %s", (_name, href) => {
    expect(repeatedHash(href, here)).toBeUndefined();
  });
});
