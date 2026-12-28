import { describe, expect, it } from "vitest";

import { citedAnswer } from "./rag-answer.ts";

const source = (label: string) => ({
  href: `/uu/1/1974/#${label}`,
  title: "Perkawinan",
  label,
  citation: "UU 1/1974",
  revoked: false,
  excerpts: [],
});

const [a, b, c] = [source("a"), source("b"), source("c")];

describe(citedAnswer, () => {
  it.each([
    [
      "Umur 19 [3]. Dispensasi [1][3].",
      "Umur 19 [1]. Dispensasi [2][1].",
      [c, a],
    ],
    ["Umur 19 [2, 3].", "Umur 19 [1][2].", [b, c]],
    ["Umur 19【2†L1-L3】【3】.", "Umur 19 [1][2].", [b, c]],
    ["Umur 19 [4][0].", "Umur 19.", []],
    ["Tidak ditemukan.", "Tidak ditemukan.", []],
  ])("keeps only the sources %j names", (text, answer, citations) => {
    expect(citedAnswer(text, [a, b, c])).toStrictEqual({ answer, citations });
  });

  it("turns Markdown headings, lists and emphasis into plain text", () => {
    expect(
      citedAnswer(
        "### **Hak Anda:**\n*   Upah\n- Cuti non-aktif\n*\u00A0Pesangon\n  \u2011\u202F1 bulan\n*Belum diketahui:* 2 * 3 * 4",
        []
      ).answer
    ).toBe(
      "Hak Anda:\n• Upah\n• Cuti non-aktif\n• Pesangon\n• 1 bulan\nBelum diketahui: 2 * 3 * 4"
    );
  });

  it.each([
    [
      "takes the question asked back off the answer",
      "Pencurian dipidana [1].\n\n**TANYA:** Apakah motor itu sumber nafkah Anda [1]? | Ya | Tidak | Tidak tahu",
      {
        answer: "Pencurian dipidana [1].",
        followUp: {
          question: "Apakah motor itu sumber nafkah Anda?",
          choices: ["Ya", "Tidak", "Tidak tahu"],
        },
      },
    ],
    [
      "keeps a question without replies to choose from in the answer",
      "Pencurian dipidana [1].\nTANYA: Di mana motor itu dicuri?",
      { answer: "Pencurian dipidana [1].\n\nDi mana motor itu dicuri?" },
    ],
  ])("%s", (_name, text, expected) => {
    expect(citedAnswer(text, [a])).toStrictEqual({
      ...expected,
      citations: [a],
    });
  });
});
