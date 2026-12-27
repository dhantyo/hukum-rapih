import { describe, expect, it } from "vitest";

import { placeOver } from "./dialog-place.ts";

describe(placeOver, () => {
  it("covers a wide button exactly", () => {
    expect(placeOver({ left: 377, top: 10, width: 672 }, 1440)).toStrictEqual({
      left: 377,
      top: 10,
      width: 672,
    });
  });

  it("grows past a narrow button from the same left edge", () => {
    expect(placeOver({ left: 165, top: 10, width: 337 }, 820)).toStrictEqual({
      left: 165,
      top: 10,
      width: 544,
    });
  });

  it("moves left when it would leave the window", () => {
    expect(placeOver({ left: 165, top: 10, width: 200 }, 660)).toStrictEqual({
      left: 100,
      top: 10,
      width: 544,
    });
  });

  it("stays in view when the header is scrolled away", () => {
    expect(placeOver({ left: 165, top: -54, width: 337 }, 820).top).toBe(8);
  });
});
