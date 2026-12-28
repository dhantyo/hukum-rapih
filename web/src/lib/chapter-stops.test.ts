import { describe, expect, it } from "vitest";

import type { AknNode } from "../server/records/reader-text.ts";
import { chapterIndexOf, chapterStops } from "./chapter-stops.ts";

const node = (tag: string, eId: string, children: AknNode[] = []) =>
  ({
    tag,
    eId,
    num: eId.split("_").at(-1),
    children,
  }) satisfies AknNode;

const text = {
  body: [
    node("chapter", "chp_I", [node("article", "art_1")]),
    node("chapter", "chp_II", [
      node("part", "chp_II__part_1", [node("article", "art_2")]),
    ]),
    node("chapter", "chp_III", [node("article", "art_20")]),
  ],
  anchors: { art_2: "pasal-2" },
};

describe(chapterStops, () => {
  it("names each BAB in reading order, and none for a text without BAB", () => {
    expect(chapterStops(text).map(({ label }) => label)).toStrictEqual([
      "BAB I",
      "BAB II",
      "BAB III",
    ]);
    expect(
      chapterStops({ body: [node("article", "art_1")], anchors: {} })
    ).toStrictEqual([]);
  });
});

describe(chapterIndexOf, () => {
  it.each([
    ["the BAB itself", "chp_II", 1],
    ["a pasal under a Bagian of it", "art_2", 1],
    ["the short anchor of a pasal", "pasal-2", 1],
    ["an ayat, by the id of its pasal", "art_2__para_1", 1],
    ["a pasal whose number only starts like another", "art_20", 2],
    ["the Penjelasan, which follows the last BAB", "penjelasan", 2],
    ["the Penutup", "penutup", 2],
    ["no place at all", "", 0],
    ["an id the text does not have", "art_99", 0],
  ])("finds %s", (_, id, index) => {
    expect(chapterIndexOf(text, id)).toBe(index);
  });
});
