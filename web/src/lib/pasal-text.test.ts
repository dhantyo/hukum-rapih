import { describe, expect, it } from "vitest";

import { ayatOf, quoteOf, withoutPasalHeading } from "./pasal-text.ts";

const rateSecond = (part: string) => (part.startsWith("(2)") ? 1 : 0);
const LONG = "kata ".repeat(120).trim();

describe(withoutPasalHeading, () => {
  it("drops the number the record begins with", () => {
    expect(withoutPasalHeading("Pasal 27A. Setiap Orang")).toBe("Setiap Orang");
  });
});

describe(ayatOf, () => {
  it("cuts before each ayat and not at a reference to one", () => {
    expect(
      ayatOf("(1) Isi satu. (2) Isi pada ayat (1) berlaku. (3) Isi tiga.")
    ).toStrictEqual([
      "(1) Isi satu.",
      "(2) Isi pada ayat (1) berlaku.",
      "(3) Isi tiga.",
    ]);
  });

  it("leaves a pasal without ayat whole", () => {
    expect(ayatOf("Hak konsumen adalah: a. hak")).toStrictEqual([
      "Hak konsumen adalah: a. hak",
    ]);
  });
});

describe(quoteOf, () => {
  it("quotes a short pasal in full", () => {
    expect(quoteOf("(1) Satu. (2) Dua.", rateSecond)).toStrictEqual({
      parts: ["(1) Satu.", "(2) Dua."],
      shortened: false,
    });
  });

  it("quotes the best ayat of a long pasal and says it is not all", () => {
    expect(quoteOf(`(1) ${LONG}. (2) ${LONG}.`, rateSecond)).toStrictEqual({
      parts: [`(2) ${LONG}.`],
      shortened: true,
    });
  });

  it("cuts a single long text at a word and says so", () => {
    const quote = quoteOf(`${LONG} ${LONG}`, () => 0);

    expect(quote.shortened).toBeTruthy();
    expect(quote.parts[0]).toMatch(/kata …$/u);
  });
});
