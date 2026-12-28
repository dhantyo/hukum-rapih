import { describe, expect, it } from "vitest";

import type { LawFirm } from "../server/records/law-firms.ts";
import { matchingFirms } from "./law-firm-search.ts";

const firm = (
  name: string,
  topic: LawFirm["topics"][number]["topic"],
  provinces: string[]
) =>
  ({
    name,
    website: "https://contoh.id",
    checkedLabel: "28 Desember 2026",
    practiceAreas: [topic],
    topics: [{ topic, area: topic }],
    offices: provinces.map((province) => ({
      city: province,
      province,
      provinceSlug: province,
      address: null,
      phones: [],
      whatsapp: null,
      email: null,
    })),
  }) satisfies LawFirm;

const firms = [
  firm("A", "pidana", ["bali", "dki-jakarta"]),
  firm("B", "pajak", ["bali"]),
  firm("C", "pidana", ["dki-jakarta"]),
];

describe(matchingFirms, () => {
  it.each([
    [{ topik: "", provinsi: "" } as const, ["A", "B", "C"]],
    [{ topik: "pidana", provinsi: "" } as const, ["A", "C"]],
    [{ topik: "", provinsi: "bali" } as const, ["A", "B"]],
    [{ topik: "pidana", provinsi: "bali" } as const, ["A"]],
    [{ topik: "pajak", provinsi: "dki-jakarta" } as const, []],
  ])("%j finds %j", (search, names) => {
    expect(matchingFirms(firms, search).map(({ name }) => name)).toStrictEqual(
      names
    );
  });

  it("shows only the offices in the chosen province", () => {
    const [found] = matchingFirms(firms, { topik: "pidana", provinsi: "bali" });

    expect(found.offices.map(({ city }) => city)).toStrictEqual(["bali"]);
  });
});
