import { describe, expect, it } from "vitest";

import { pasalLines } from "./pasal-lines.ts";

describe(pasalLines, () => {
  it.each([
    [
      "Pasal 1. (1) Berhak atas: a. upah; dan/atau b. cuti. (2) Cukup jelas.",
      "Pasal 1.\n(1) Berhak atas:\na. upah; dan/atau\nb. cuti.\n(2) Cukup jelas.",
    ],
    [
      "Alasan: a. perbuatan: 1. mengancam; atau 2. menghina.",
      "Alasan:\na. perbuatan:\n1. mengancam; atau\n2. menghina.",
    ],
    [
      "Sebagaimana dimaksud pada ayat (1) huruf a dan ayat (2) berlaku.",
      "Sebagaimana dimaksud pada ayat (1) huruf a dan ayat (2) berlaku.",
    ],
  ])("breaks %j only where an ayat or point starts", (text, lines) => {
    expect(pasalLines(text)).toBe(lines);
  });
});
