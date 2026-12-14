import { describe, expect, it } from "vitest";

import { columnBasis } from "./column-basis.ts";

describe(columnBasis, () => {
  const names = ["UU 4/2009", "UU 2/2025", "UU 3/2020"];

  it("makes the first column the base", () => {
    expect(columnBasis(names, 0)).toBe("dasar perbandingan");
  });

  it("names the column on the left, in the order shown", () => {
    expect(columnBasis(names, 1)).toBe("dibanding UU 4/2009");
    expect(columnBasis(names, 2)).toBe("dibanding UU 2/2025");
  });
});
