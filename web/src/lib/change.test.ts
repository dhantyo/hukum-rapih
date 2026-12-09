import * as v from "valibot";
import { describe, expect, it } from "vitest";

import { publishedChange } from "./change.ts";

describe("the status words of a published comparison", () => {
  it("are read as the one internal Change", () => {
    expect(v.parse(publishedChange, "sama")).toBe("same");
    expect(v.parse(publishedChange, "berubah")).toBe("mod");
    expect(v.parse(publishedChange, "baru")).toBe("ins");
    expect(v.parse(publishedChange, "dihapus")).toBe("del");
  });

  it("refuse a word that is not published", () => {
    expect(v.is(publishedChange, "ins")).toBeFalsy();
    expect(v.is(publishedChange, "diubah")).toBeFalsy();
  });
});
