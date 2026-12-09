import { describe, expect, it } from "vitest";

import type { Catalog, LawCatalogEntry } from "./catalog-record.ts";
import { searchMatches, tokensOf } from "./search-matches.ts";
import {
  buildShards,
  keysOfPrefix,
  mergeShards,
  queryPrefixes,
  shardFile,
} from "./search-shards.ts";

const TITLES = [
  "Pertambangan Mineral dan Batubara",
  "Informasi dan Transaksi Elektronik",
  "Perubahan atas Undang-Undang tentang Pajak Penghasilan",
  "Perseroan Terbatas",
  "Kepailitan dan Penundaan Kewajiban Pembayaran Utang",
  "Pajak Pertambahan Nilai",
  "Penanaman Modal",
  "Perlindungan Konsumen",
];

const law = (index: number) =>
  ({
    id: `uu_${index}_${2000 + (index % 25)}`,
    s: index % 5 === 0 ? ["UU ITE", "UU PT", "Minerba"][index % 3] : null,
    c: `UU ${index}/${2000 + (index % 25)}`,
    t: TITLES[index % TITLES.length],
    n: String(index),
    y: 2000 + (index % 25),
    st: index % 4 === 0 ? "diubah" : "berlaku",
    m: index % 7 === 0 ? [`uu_${index - 7}_${2000 + ((index - 7) % 25)}`] : [],
    k: index % 3,
    u: `/uu/${index}/${2000 + (index % 25)}/`,
  }) satisfies LawCatalogEntry;

const laws = Array.from({ length: 60 }, (_, index) => law(index + 1));

const whole: Catalog = {
  laws,
  koleksi: [
    {
      slug: "ite",
      name: "UU ITE",
      named: true,
      t: "Informasi dan Transaksi Elektronik",
      a: ["ITE"],
      k: 2,
      u: "/koleksi/ite/",
      mem: [
        [laws[4].id, "pokok"],
        [laws[9].id, "perubahan pertama"],
        ["uu_gone", "digantikan"],
      ],
    },
    {
      slug: "pajak",
      name: "Pajak",
      named: false,
      t: "Pajak Penghasilan",
      a: [],
      k: 0,
      u: "/koleksi/pajak/",
      mem: [[laws[2].id, "pokok"]],
    },
  ],
};

const shards = buildShards(whole);
const keys = [...shards.keys()];

const answerFromShards = (query: string) => {
  const wanted = queryPrefixes(query).flatMap((prefix) =>
    keysOfPrefix(prefix, keys)
  );

  return searchMatches(
    query,
    mergeShards(wanted.flatMap((key) => shards.get(key) ?? []))
  );
};

const queries = [
  ...new Set([
    ...whole.laws.flatMap((entry) => [
      ...tokensOf(`${entry.c} ${entry.t} ${entry.s ?? ""}`),
      entry.c,
      `pasal 5 ${entry.c}`,
    ]),
    "pasal 27 ite",
    "ite pasal 27",
    "pasal 3 pajak",
    "pajak penghasilan",
    "perseroan terbatas",
    "uu",
    "zzz",
    "a",
    "p",
    "pe tam",
    "informasi elektronik",
    "",
  ]),
];

describe("searching a part of the catalog", () => {
  it.each(queries)("answers %j as the whole catalog does", (query) => {
    expect(answerFromShards(query)).toStrictEqual(searchMatches(query, whole));
  });

  it("holds a law with the laws of the collection that names it", () => {
    const [ite] = whole.koleksi;
    const part = shards.get("ite");

    expect(part?.koleksi).toStrictEqual([ite]);
    expect(part?.laws.map((entry) => entry.id)).toStrictEqual(
      expect.arrayContaining([laws[4].id, laws[9].id])
    );
  });

  it("reaches a short word through every key that starts with it", () => {
    expect(keysOfPrefix("pa", ["paja", "pasa", "pen"])).toStrictEqual([
      "paja",
      "pasa",
    ]);
    expect(keysOfPrefix("pajak", [])).toStrictEqual(["paja"]);
  });

  it("names a file a path can hold", () => {
    expect(shardFile("4/20")).toBe("4_20.json");
  });
});
