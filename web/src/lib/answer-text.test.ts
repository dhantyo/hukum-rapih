import { describe, expect, it } from "vitest";

import { answerText } from "./answer-text.ts";

const source = {
  href: "/uu/1/1974/#pasal-7",
  title: "Perkawinan",
  label: "Pasal 7",
  citation: "UU 1/1974",
  revoked: false,
  excerpts: [],
};

describe(answerText, () => {
  it("a copied answer lists its sources with full addresses and marks a revoked one", () => {
    expect(
      answerText(
        "Usia minimum 19 tahun [1][2].",
        [source, { ...source, label: "Pasal 8", revoked: true }],
        "https://example.test"
      )
    ).toBe(
      `Usia minimum 19 tahun [1][2].

Sumber:
[1] Pasal 7, UU 1/1974: https://example.test/uu/1/1974/#pasal-7
[2] Pasal 8, UU 1/1974 (tidak berlaku): https://example.test/uu/1/1974/#pasal-7`
    );
  });

  it("a copied answer without sources has no source list", () => {
    expect(answerText("Tidak ditemukan.", [], "https://example.test")).toBe(
      "Tidak ditemukan."
    );
  });
});
