import { describe, expect, it } from "vitest";

import { pagefindFilters } from "./pagefind.ts";

describe(pagefindFilters, () => {
  it("passes each selected value as a one-value list", () => {
    expect(
      pagefindFilters({ jenis: "ruu", tahun: "2026", status: "berlaku" })
    ).toStrictEqual({ jenis: ["ruu"], tahun: ["2026"], status: ["berlaku"] });
  });

  it("leaves out a filter that is not set", () => {
    expect(
      pagefindFilters({ jenis: "uu", tahun: "", status: "" })
    ).toStrictEqual({ jenis: ["uu"] });
    expect(pagefindFilters({ jenis: "", tahun: "", status: "" })).toStrictEqual(
      {}
    );
  });
});
