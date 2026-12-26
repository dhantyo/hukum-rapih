import { describe, expect, it } from "vitest";

import {
  mentions,
  searchTerms,
  statesAmount,
  wordPairs,
  wordsOf,
} from "./question.ts";

const term = (word: string) => ({ word, alternatives: [word] });

describe(searchTerms, () => {
  it("keeps the telling words and searches them as the law says them", () => {
    expect(searchTerms("Berapa gaji untuk karyawan magang?")).toStrictEqual([
      { word: "gaji", alternatives: ["upah"] },
      { word: "karyawan", alternatives: ["pekerja"] },
      { word: "magang", alternatives: ["magang"] },
    ]);
  });

  it("finds nothing to search in a question without a telling word", () => {
    expect(searchTerms("Apakah boleh?")).toStrictEqual([]);
  });
});

describe(wordPairs, () => {
  it("pairs telling words only where they stand side by side", () => {
    expect(wordPairs("Berapa jam kerja dalam seminggu?")).toStrictEqual([
      ["jam", "kerja"],
    ]);
  });
});

describe(mentions, () => {
  it("takes another form of the word", () => {
    expect(mentions(wordsOf("wajib dilaporkan"), term("laporan"))).toBeTruthy();
  });

  it("refuses a word that only begins the same", () => {
    expect(mentions(wordsOf("perusahaan pialang"), term("piala"))).toBeFalsy();
  });

  it("wants the words of a phrase together", () => {
    const sim = { word: "sim", alternatives: ["surat izin mengemudi"] };

    expect(mentions(wordsOf("Surat Izin Mengemudi A"), sim)).toBeTruthy();
    expect(mentions(wordsOf("izin surat mengemudi"), sim)).toBeFalsy();
  });
});

describe(statesAmount, () => {
  it("tells a number of its own from the number of an ayat or a pasal", () => {
    expect(statesAmount("(2) paling singkat 3 (tiga) bulan")).toBeTruthy();
    expect(
      statesAmount("(2) dimaksud pada ayat (1) dan Pasal 88 berlaku")
    ).toBeFalsy();
  });
});
