import { describe, expect, it } from "vitest";

import { searchFormUrl } from "./search-form.ts";

const formOf = (text: string) => {
  const form = new FormData();
  form.set("q", text);

  return form;
};

describe(searchFormUrl, () => {
  it("is /peraturan/ with the text and no filters", () => {
    expect(searchFormUrl(formOf("uu 11/2020"))).toBe(
      "/peraturan/?q=uu+11%2F2020"
    );
  });

  it("trims the text and is the bare list for an empty one", () => {
    expect(searchFormUrl(formOf("  minerba "))).toBe("/peraturan/?q=minerba");
    expect(searchFormUrl(formOf("   "))).toBe("/peraturan/");
  });
});
