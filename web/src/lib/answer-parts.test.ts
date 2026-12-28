import { describe, expect, it } from "vitest";

import { answerBlocks } from "./answer-parts.ts";

const source = (label: string) => ({
  href: `/uu/1/1974/#${label}`,
  title: "Perkawinan",
  label,
  citation: "UU 1/1974",
  revoked: false,
  excerpts: [`Isi ${label}`],
});

const [a, b] = [source("a"), source("b")];

describe(answerBlocks, () => {
  it.each([
    [
      "Umur 19 [1][2].",
      [
        { text: "Umur 19 " },
        { text: "[1]", source: a },
        { text: "[2]", source: b },
        { text: "." },
      ],
    ],
    ["Umur 19 [0][3].", [{ text: "Umur 19 [0][3]." }]],
  ])("links the numbers of %j that have a source", (answer, parts) => {
    expect(answerBlocks(answer, [a, b])).toStrictEqual([
      { kind: "paragraph", parts },
    ]);
  });

  it("keeps a list together across blank lines under its heading, with each item's own mark", () => {
    expect(
      answerBlocks("Hak Anda:\n1. Upah [1]\n\n  • Cuti\nSelesai.", [a])
    ).toStrictEqual([
      { kind: "heading", parts: [{ text: "Hak Anda:" }] },
      {
        kind: "list",
        items: [
          {
            mark: "1.",
            parts: [{ text: "Upah " }, { text: "[1]", source: a }],
          },
          { mark: "•", parts: [{ text: "Cuti" }] },
        ],
      },
      { kind: "paragraph", parts: [{ text: "Selesai." }] },
    ]);
  });
});
