import { describe, expect, it } from "vitest";

import { linkedParts } from "./text-links.ts";

describe(linkedParts, () => {
  it("links each cited law and pasal in the order they appear", () => {
    const text =
      "Pasal 5 ayat (1) dan Pasal 20 Undang-Undang Nomor 8 Tahun 1981;";

    expect(
      linkedParts(text, [
        { text: "Pasal 5", href: "/uu/8/1981/#pasal-5" },
        { text: "Pasal 20", href: "/uu/8/1981/#pasal-20" },
      ])
    ).toStrictEqual([
      { text: "Pasal 5", href: "/uu/8/1981/#pasal-5" },
      { text: " ayat (1) dan " },
      { text: "Pasal 20", href: "/uu/8/1981/#pasal-20" },
      { text: " Undang-Undang Nomor 8 Tahun 1981;" },
    ]);
  });

  it("links the later of two equal words when the first was already passed", () => {
    expect(
      linkedParts("Pasal 3 dan Pasal 3", [
        { text: "Pasal 3", href: "/a/" },
        { text: "Pasal 3", href: "/b/" },
      ])
    ).toStrictEqual([
      { text: "Pasal 3", href: "/a/" },
      { text: " dan " },
      { text: "Pasal 3", href: "/b/" },
    ]);
  });

  it("keeps the text whole when a link's words are not in it", () => {
    expect(
      linkedParts("Menimbang:", [{ text: "Pasal 9", href: "/a/" }])
    ).toStrictEqual([{ text: "Menimbang:" }]);
  });
});
