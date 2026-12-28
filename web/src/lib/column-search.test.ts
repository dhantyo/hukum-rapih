import { describe, expect, it } from "vitest";

import type { Catalog } from "./catalog-record.ts";
import { matchColumns } from "./column-search.ts";
import { buildCatalogItems } from "./regulations.ts";

const law = (
  jenis: string,
  number: string,
  year: number,
  title: string,
  short: string | null = null
) => ({
  id: `${jenis}_${number}_${year}`,
  s: short,
  c: `${jenis.toUpperCase()} ${number}/${year}`,
  t: title,
  n: number,
  y: year,
  st: "berlaku",
  m: [],
  k: 0,
  u: `/${jenis}/${number}/${year}/`,
});

const catalog = {
  laws: [
    law("uu", "27", 2026, "Pelindungan Ketenagakerjaan"),
    law("pp", "270", 2020, "Air Tanah"),
    law("pp", "27", 2012, "Izin Lingkungan"),
    law("uu", "11", 2008, "Informasi dan Transaksi Elektronik", "UU ITE"),
    law("pp", "16a", 1950, "Uang Jalan"),
  ],
  koleksi: [],
} satisfies Catalog;

const find = (columns: { nomor?: string; judul?: string }) =>
  matchColumns(buildCatalogItems(catalog, []), {
    nomor: "",
    judul: "",
    ...columns,
  }).map(({ cite }) => cite);

describe(matchColumns, () => {
  it.each([
    [
      "a whole number, not the start of one",
      "27",
      ["UU 27/2026", "PP 27/2012"],
    ],
    ["a year", "2020", ["PP 270/2020"]],
    ["a number with a letter after it", "16", ["PP 16a/1950"]],
    ["a kind of law and a number", "uu 27", ["UU 27/2026"]],
    ["a citation half typed", "27/20", ["UU 27/2026", "PP 27/2012"]],
    ["a citation in words", "PP 27 tahun 2012", ["PP 27/2012"]],
    ["no law for a word", "kerja", []],
  ])("finds in the number column %s", (_, nomor, cites) => {
    expect(find({ nomor })).toStrictEqual(cites);
  });

  it.each([
    ["the starts of words in any order", "elek info", ["UU 11/2008"]],
    ["the short name", "ite", ["UU 11/2008"]],
    ["no part inside a word", "tenaga", []],
    ["no law when one word is missing", "air uang", []],
  ])("finds in the title column %s", (_, judul, cites) => {
    expect(find({ judul })).toStrictEqual(cites);
  });

  it("narrows by both columns", () => {
    expect(find({ nomor: "27", judul: "izin" })).toStrictEqual(["PP 27/2012"]);
  });

  it("leaves every law for text without a letter or digit", () => {
    expect(find({ nomor: "?", judul: " " })).toHaveLength(catalog.laws.length);
  });
});
