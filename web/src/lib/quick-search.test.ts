import { describe, expect, it } from "vitest";

import type { Catalog } from "./catalog-record.ts";
import { quickMatches } from "./quick-search.ts";
import { buildSearchItems } from "./regulations.ts";

const law = (
  number: string,
  year: number,
  title: string,
  short: string | null = null,
  status = "berlaku"
) => ({
  id: `uu_${number}_${year}`,
  s: short,
  c: `UU ${number}/${year}`,
  t: title,
  n: number,
  y: year,
  st: status,
  m: [],
  k: 0,
  u: `/uu/${number}/${year}/`,
});

const catalog = {
  laws: [
    law("11", 2008, "Informasi dan Transaksi Elektronik", "UU ITE"),
    law("13", 2003, "Ketenagakerjaan"),
    law("6", 2017, "Arsitek"),
    law("14", 1969, "Pokok Ketenagakerjaan", null, "dicabut"),
    {
      ...law("", 0, "RUU tentang Perampasan Aset", "RUU Perampasan Aset"),
      id: "ruu_perampasan-aset",
      c: "RUU",
      st: "ruu",
      u: "/ruu/perampasan-aset/",
    },
  ],
  koleksi: [
    {
      slug: "ite",
      name: "ITE",
      named: true,
      t: "Informasi dan Transaksi Elektronik",
      a: [],
      k: 1,
      u: "/koleksi/ite/",
      mem: [["uu_11_2008", "pokok"]],
    },
  ],
} satisfies Catalog;

const search = (query: string) => {
  const found = quickMatches(query, catalog, buildSearchItems(catalog));

  return {
    articles: found.articles.map(({ url }) => url),
    laws: found.laws.map(({ u }) => u),
    direct: found.direct,
  };
};

describe(quickMatches, () => {
  it("offers only the pasal when the query names one", () => {
    expect(search("pasal 27 UU ITE")).toStrictEqual({
      articles: ["/uu/11/2008/#pasal-27"],
      laws: [],
      direct: true,
    });
  });

  it.each([
    ["a common name", "UU ITE", "/uu/11/2008/"],
    ["a citation", "UU 13 tahun 2003", "/uu/13/2003/"],
    ["a repealed law's citation", "UU 14/1969", "/uu/14/1969/"],
  ])("opens the law first for %s", (_, query, href) => {
    const found = search(query);

    expect(found.direct).toBeTruthy();
    expect(found.laws[0]).toBe(href);
  });

  it("leaves words to the full text, and lists the laws in force before the repealed", () => {
    expect(search("ketenagakerjaan")).toStrictEqual({
      articles: [],
      laws: ["/uu/13/2003/", "/uu/14/1969/"],
      direct: false,
    });
  });

  it("does not open another law for a citation no law has", () => {
    expect(search("UU 99/2099").direct).toBeFalsy();
  });

  it("leaves out a law that only holds the letters of a word when another has the word", () => {
    expect(search("uu ite").laws).toStrictEqual(["/uu/11/2008/"]);
  });

  it("still finds a law through a typo", () => {
    expect(search("arsitex").laws).toStrictEqual(["/uu/6/2017/"]);
  });

  it("finds a bill by its name", () => {
    expect(search("perampasan aset").laws).toStrictEqual([
      "/ruu/perampasan-aset/",
    ]);
  });

  it.each(["", "?!"])("offers nothing for %j", (query) => {
    expect(search(query)).toStrictEqual({
      articles: [],
      laws: [],
      direct: false,
    });
  });
});
