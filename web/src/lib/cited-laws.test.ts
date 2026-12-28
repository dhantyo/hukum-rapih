import { describe, expect, it } from "vitest";

import { citedLaws } from "./cited-laws.ts";

describe(citedLaws, () => {
  it.each([
    ["Apa isi UU 13/2003?", ["/uu/13/2003/"]],
    ["uu no. 13 tahun 2003 pasal 156", ["/uu/13/2003/"]],
    ["Undang-Undang Nomor 1 Tahun 1974", ["/uu/1/1974/"]],
    ["undang undang nomor 1 tahun 1974", ["/uu/1/1974/"]],
    [
      "Peraturan Pemerintah Pengganti Undang-Undang Nomor 2 Tahun 2022",
      ["/perppu/2/2022/"],
    ],
    ["Peraturan Pemerintah Nomor 35 Tahun 2021", ["/pp/35/2021/"]],
    ["Pasal 28 UUD 1945", ["/uud/1945/"]],
    [
      "Undang-Undang Dasar Negara Republik Indonesia Tahun 1945",
      ["/uud/1945/"],
    ],
    [
      "Bedakan UU 13/2003, UU 6 2023 dan UU 13/2003",
      ["/uu/13/2003/", "/uu/6/2023/"],
    ],
    ["Saya di-PHK tanpa pesangon sejak 2023", []],
    ["Apa isi UU ITE?", []],
  ])("reads %j", (text, addresses) => {
    expect(citedLaws(text)).toStrictEqual(addresses);
  });
});
