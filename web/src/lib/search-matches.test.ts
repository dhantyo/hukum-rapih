import { describe, expect, it } from "vitest";

import type { Catalog } from "./catalog-record.ts";
import { shortcutMatches, tokenise } from "./search-matches.ts";

const catalog: Catalog = {
  laws: [
    {
      id: "uu_11_2008",
      s: "UU ITE",
      c: "UU 11/2008",
      t: "Informasi dan Transaksi Elektronik",
      n: "11",
      y: 2008,
      st: "diubah",
      m: [],
      k: 2,
      u: "/uu/11/2008/",
    },
    {
      id: "uu_19_2016",
      s: null,
      c: "UU 19/2016",
      t: "Perubahan atas UU 11/2008",
      n: "19",
      y: 2016,
      st: "berlaku",
      m: ["uu_11_2008"],
      k: 0,
      u: "/uu/19/2016/",
    },
    {
      id: "uu_4_2009",
      s: null,
      c: "UU 4/2009",
      t: "Pertambangan Mineral dan Batubara",
      n: "4",
      y: 2009,
      st: null,
      m: [],
      k: 0,
      u: "/uu/4/2009/",
    },
    {
      id: "perppu_4_2009",
      s: null,
      c: "Perppu 4/2009",
      t: "Perubahan Pertama",
      n: "4",
      y: 2009,
      st: "tidak_berlaku",
      m: [],
      k: 0,
      u: "/perppu/4/2009/",
    },
  ],
  koleksi: [
    {
      slug: "ite",
      name: "UU ITE",
      named: true,
      t: "Informasi dan Transaksi Elektronik",
      a: [],
      k: 2,
      u: "/koleksi/ite/",
      mem: [
        ["uu_11_2008", "pokok"],
        ["uu_19_2016", "perubahan pertama"],
        ["uu_gone", "digantikan"],
      ],
    },
  ],
};

describe(shortcutMatches, () => {
  it("lists a collection with the laws inside it, resolved from the catalog", () => {
    const [collection] = shortcutMatches("ite", catalog).collections;

    expect(collection).toMatchObject({
      name: "UU ITE",
      subject: "Informasi dan Transaksi Elektronik",
      count: 2,
      changed: 2,
    });

    expect(collection.members).toStrictEqual([
      {
        role: "pokok",
        cite: "UU 11/2008",
        title: "Informasi dan Transaksi Elektronik",
        url: "/uu/11/2008/",
      },
      {
        role: "perubahan pertama",
        cite: "UU 19/2016",
        title: "Perubahan atas UU 11/2008",
        url: "/uu/19/2016/",
      },
      { role: "digantikan", cite: "uu_gone", title: null, url: null },
    ]);
  });

  it("shows no collection for a query that is a citation", () => {
    expect(shortcutMatches("uu 11/2008", catalog).collections).toStrictEqual(
      []
    );
  });

  it.each([
    ["pasal 5 4/2009", ["/uu/4/2009/#pasal-5", "/perppu/4/2009/#pasal-5"]],
    ["pasal 5 uu 4/2009", ["/uu/4/2009/#pasal-5"]],
    ["pasal 5 perppu 4/2009", ["/perppu/4/2009/#pasal-5"]],
  ])(
    "goes to a pasal of the law %s names, of either jenis when none is named",
    (query, urls) => {
      expect(
        shortcutMatches(query, catalog).articles.map(({ url }) => url)
      ).toStrictEqual(urls);
    }
  );

  it("goes straight to a pasal of a named law", () => {
    const [article] = shortcutMatches("pasal 27 ite", catalog).articles;

    expect(article).toMatchObject({
      label: "Pasal 27 UU ITE",
      url: "/uu/11/2008/#pasal-27",
    });

    expect(article.law.status).toStrictEqual({
      key: "diubah",
      label: "Diubah",
    });
  });
});

describe("tokenising the catalog ahead of a search", () => {
  it("leaves every answer as it was", () => {
    const before = ["ite", "uu 4/2009", "pasal 27 ite", "tambang"].map(
      (query) => shortcutMatches(query, catalog)
    );

    tokenise(catalog);

    expect(
      ["ite", "uu 4/2009", "pasal 27 ite", "tambang"].map((query) =>
        shortcutMatches(query, catalog)
      )
    ).toStrictEqual(before);
  });
});
