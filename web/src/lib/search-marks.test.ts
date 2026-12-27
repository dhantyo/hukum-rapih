import { describe, expect, it } from "vitest";

import { markedParts } from "./search-marks.ts";

const marked = (text: string, query: string) =>
  markedParts(text, query)
    .map((part) => (part.marked ? `[${part.text}]` : part.text))
    .join("");

describe(markedParts, () => {
  it.each([
    ["one letter at the start of words only", "a", "[A]nggaran dan [a]set"],
    ["more of the word as it is typed", "angg", "[Angg]aran dan aset"],
    [
      "every word of the query, in any order",
      "aset dan",
      "Anggaran [dan] [aset]",
    ],
    [
      "the longer of two words that both fit",
      "an anggar",
      "[Anggar]an dan aset",
    ],
  ])("marks %s", (_, query, expected) => {
    expect(marked("Anggaran dan aset", query).toLowerCase()).toBe(
      expected.toLowerCase()
    );
  });

  it("marks the kind, number and year of a citation", () => {
    expect(marked("PP 35/2021", "pp 35 2021")).toBe("[PP] [35]/[2021]");
    expect(marked("PP 35/2021", "PP 35/2021")).toBe("[PP] [35/2021]");
  });

  it("marks each part of a hyphenated word", () => {
    expect(marked("Undang-Undang Darurat", "undang")).toBe(
      "[Undang]-[Undang] Darurat"
    );
  });

  it.each(["", "?!", "(", "xyz"])("marks nothing for %j", (query) => {
    expect(markedParts("Aset (negara)", query)).toStrictEqual([
      { text: "Aset (negara)", marked: false },
    ]);
  });
});
