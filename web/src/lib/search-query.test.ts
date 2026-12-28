import { describe, expect, it } from "vitest";

import { isCited, parseCite, pasalOf } from "./search-query.ts";

describe(pasalOf, () => {
  it.each([
    ["pasal 27 uu ite", "uu ite"],
    ["pasal 27 ayat (3) uu ite", "uu ite"],
    ["Pasal 27 ayat (1) huruf a UU 11 Tahun 2008", "uu 11 tahun 2008"],
    ["uu ite pasal 27", "uu ite"],
  ])("reads the pasal and the law of %s", (query, rest) => {
    expect(pasalOf(query)).toStrictEqual({ num: "27", rest });
  });
});

const cited = (query: string, cite: string) => {
  const found = parseCite(query);

  return found !== undefined && isCited(cite, found);
};

describe(isCited, () => {
  it("tells apart laws of one number and year by the jenis the query names", () => {
    expect(cited("PP 35 tahun 2021", "PP 35/2021")).toBeTruthy();
    expect(cited("PP 35 tahun 2021", "UU 35/2021")).toBeFalsy();
    expect(cited("35/2021", "UU 35/2021")).toBeTruthy();
  });

  it("does not take the end of a longer number", () => {
    expect(cited("uu 5/2021", "UU 35/2021")).toBeFalsy();
  });
});
