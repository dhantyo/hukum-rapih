import { describe, expect, it } from "vitest";

import type { AknNode } from "../server/records/reader-text.ts";
import { pasalSequence, stopIndex } from "./pasal-sequence.ts";

const article = (eId: string, num?: string, heading?: string) =>
  ({ tag: "article", eId, num, heading, children: [] }) satisfies AknNode;

const heading = (tag: string, num: string, children: AknNode[]) =>
  ({ tag, num, children }) satisfies AknNode;

const text = {
  body: [
    article("art_1", "1"),
    heading("chapter", "I", [
      article("chp_I__art_2", "2"),
      heading("part", "Kesatu", [article("chp_I__part_1__art_2A", "2A")]),
    ]),
    heading("chapter", "II", [
      article("chp_II__art_2_2", "2"),
      article("chp_II__art_nn_1", undefined, "Pasal Penutup"),
    ]),
  ],
  anchors: {
    art_1: "pasal-1",
    chp_I__art_2: "pasal-2",
    chp_I__part_1__art_2A: "pasal-2a",
  },
};

describe("the pasal of a text in reading order", () => {
  const stops = pasalSequence(text);

  it("crosses BAB and Bagian, and keeps a pasal that stands before the first BAB", () => {
    expect(stops.map((stop) => stop.label)).toStrictEqual([
      "Pasal 1",
      "Pasal 2",
      "Pasal 2A",
      "Pasal 2",
      "Pasal Penutup",
    ]);
  });

  it("gives a repeated or unnumbered pasal an address of its own", () => {
    expect(stops.map((stop) => stop.key)).toStrictEqual([
      "1",
      "2",
      "2a",
      "chp_II__art_2_2",
      "chp_II__art_nn_1",
    ]);
  });

  it("names the headings a pasal stands under, outermost first", () => {
    expect(stops[2].under.map((node) => node.num)).toStrictEqual([
      "I",
      "Kesatu",
    ]);
  });

  it.each([
    ["2a", 2],
    ["2A", 2],
    ["chp_ii__art_2_2", 3],
    ["99", -1],
  ])("finds the pasal an address names: %s", (key, index) => {
    expect(stopIndex(stops, key)).toBe(index);
  });
});
