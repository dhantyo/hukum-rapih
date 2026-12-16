import { describe, expect, it } from "vitest";

import { showsScrollTop } from "./scroll-top.ts";

describe(showsScrollTop, () => {
  it("stays hidden within a viewport of the top", () => {
    expect(showsScrollTop(0, 800, false)).toBeFalsy();
    expect(showsScrollTop(800, 800, false)).toBeFalsy();
  });

  it("shows once the reader is past a viewport", () => {
    expect(showsScrollTop(801, 800, false)).toBeTruthy();
  });

  it("stays shown until back within half a viewport", () => {
    expect(showsScrollTop(500, 800, true)).toBeTruthy();
    expect(showsScrollTop(400, 800, true)).toBeFalsy();
  });
});
