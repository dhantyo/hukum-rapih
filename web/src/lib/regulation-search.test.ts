import { describe, expect, it } from "vitest";

import { rankRegulations } from "./regulation-search.ts";
import type { RegulationItem } from "./regulations.ts";

const law = (cite: string, title: string, short: string | null = null) =>
  ({
    u: `/uu/${cite}/`,
    jenis: "uu",
    title,
    short,
    cite,
    year: 2020,
    number: "1",
    statusKey: "berlaku",
    statusLabel: "Berlaku",
    date: null,
    stageText: null,
    changed: 0,
    amends: [],
    hasText: true,
  }) satisfies RegulationItem;

const minerba = law(
  "UU 4/2009",
  "Pertambangan Mineral dan Batubara",
  "UU Minerba"
);

const items = [
  law("UU 14/2009", "Perubahan Atas Undang-Undang tentang Lalu Lintas"),
  law(
    "UU 3/2020",
    "Perubahan Atas Undang-Undang Nomor 4 Tahun 2009 tentang Pertambangan Mineral dan Batubara"
  ),
  minerba,
  law("UU 1/2023", "Kitab Undang-Undang Hukum Pidana", "KUHP"),
  law("UU 11/2008", "Informasi dan Transaksi Elektronik", "UU ITE"),
];

const cites = (query: string) =>
  rankRegulations(items, query).map((found) => found.cite);

describe(rankRegulations, () => {
  it("finds a law by its cite written in words, best match first", () => {
    expect(cites("uu 4 2009")[0]).toBe("UU 4/2009");
  });

  it("finds a law by its short name", () => {
    expect(cites("minerba")).toContain("UU 4/2009");
    expect(cites("kuhp")).toStrictEqual(["UU 1/2023"]);
  });

  it("finds a law despite a typo in a word", () => {
    expect(cites("pertambangn mineral")).toContain("UU 4/2009");
    expect(cites("pertambangn mineral")).not.toContain("UU 11/2008");
  });

  it("finds a law with the words in any order", () => {
    expect(cites("batubara pertambangan")).toContain("UU 4/2009");
    expect(cites("pidana hukum")).toStrictEqual(["UU 1/2023"]);
  });

  it("returns nothing for a query that matches no item", () => {
    expect(cites("zzzzzz")).toStrictEqual([]);
  });

  it("leaves the items as they are for a query the matcher aborts on", () => {
    expect(rankRegulations(items, "///")).toStrictEqual(items);
  });
});
