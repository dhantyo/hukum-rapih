import { describe, expect, it } from "vitest";

import { splitExplanations } from "./explanations.ts";

const paragraph = (text: string) => ({
  tag: "p",
  text,
  children: [],
});

const article = (num: string, text: string) => ({
  tag: "article",
  num,
  children: [paragraph(text)],
});

describe(splitExplanations, () => {
  it("attaches matching entries per pasal, omits Cukup jelas, and drops empty wrappers", () => {
    const result = splitExplanations({
      anchors: { art_1: "pasal-1", art_45a: "pasal-45a" },
      penjelasan: [
        {
          tag: "part",
          heading: "PENJELASAN",
          children: [
            {
              tag: "part",
              num: "I",
              heading: "UMUM",
              children: [paragraph("Latar belakang undang-undang.")],
            },
            {
              tag: "part",
              num: "II",
              heading: "PASAL DEMI PASAL",
              children: [
                article("1", "Cukup jelas."),
                article("45A", "Penjelasan Pasal 45A."),
              ],
            },
          ],
        },
      ],
    });

    expect([...result.byPasal.keys()]).toStrictEqual(["45a"]);
    expect(result.byPasal.get("45a")?.children[0]?.text).toBe(
      "Penjelasan Pasal 45A."
    );
    expect(result.general).toHaveLength(1);
    expect(
      result.general[0]?.children.map((child) => child.heading)
    ).toStrictEqual(["UMUM"]);
  });

  it("keeps unmatched entries under PASAL DEMI PASAL in general", () => {
    const result = splitExplanations({
      anchors: { art_1: "pasal-1" },
      penjelasan: [
        {
          tag: "part",
          num: "II",
          heading: "PASAL DEMI PASAL",
          children: [
            article("1", "Penjelasan Pasal 1."),
            article("99", "Penjelasan tambahan."),
          ],
        },
      ],
    });

    expect([...result.byPasal.keys()]).toStrictEqual(["1"]);
    expect(result.general).toHaveLength(1);
    expect(result.general[0]?.children.map((child) => child.num)).toStrictEqual(
      ["99"]
    );
  });
});
