import { describe, expect, it } from "vitest";

import { rankRegulations, withNamedFirst } from "./regulation-search.ts";
import type { RegulationItem } from "./regulations.ts";

const law = (
  cite: string,
  title: string,
  short: string | null = null,
  statusKey = "berlaku"
) =>
  ({
    u: `/uu/${cite}/`,
    jenis: "uu",
    title,
    short,
    cite,
    year: 2020,
    number: "1",
    statusKey,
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

const labour = [
  law("UU 13/2003", "Ketenagakerjaan", null, "tidak_berlaku"),
  law("UU 25/1997", "Ketenagakerjaan", null, "dicabut"),
  law("UU 27/2026", "Pelindungan Ketenagakerjaan"),
];

const labourCites = (query: string) =>
  rankRegulations(labour, query).map((found) => found.cite);

describe("a citation", () => {
  it.each([
    "UU 4 tahun 2009",
    "uu no. 4 tahun 2009",
    "Undang-Undang Nomor 4 Tahun 2009",
    "UU Nomor 4 Tahun 2009 tentang Pertambangan Mineral dan Batubara",
    "UU 4/2009",
  ])("finds the law first, as people write it: %s", (query) => {
    expect(cites(query)[0]).toBe("UU 4/2009");
  });

  it("finds a law no longer in force", () => {
    expect(labourCites("UU 13 tahun 2003")[0]).toBe("UU 13/2003");
  });
});

describe(withNamedFirst, () => {
  it("puts the law a name points to first, once, even when the words did not find it", () => {
    const [other] = items;

    expect(withNamedFirst([other, minerba], items, [minerba.u])).toStrictEqual([
      minerba,
      other,
    ]);
    expect(withNamedFirst([other], items, [minerba.u])).toStrictEqual([
      minerba,
      other,
    ]);
  });

  it("leaves out a named law that the filters took away", () => {
    const [other] = items;

    expect(withNamedFirst([other], [other], [minerba.u])).toStrictEqual([
      other,
    ]);
  });
});

describe("laws no longer in force", () => {
  it.each(["ketenagakerjaan", "uu ketenagakerjan"])(
    "come after the law in force for %s (2026-12-26: UU 13/2003 stood above UU 27/2026)",
    (query) => {
      expect(labourCites(query)[0]).toBe("UU 27/2026");
      expect(labourCites(query)).toHaveLength(3);
    }
  );

  it("keep their place for a citation, which names one law", () => {
    expect(labourCites("uu 13/2003")[0]).toBe("UU 13/2003");
  });
});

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
