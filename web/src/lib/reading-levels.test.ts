import { describe, expect, it } from "vitest";

import type { AknNode } from "../server/records/reader-text.ts";
import { pasalSequence } from "./pasal-sequence.ts";
import { chapterChoices, pasalOf, rangeOf } from "./reading-levels.ts";

const article = (num: string) =>
  ({
    tag: "article",
    eId: `art_${num}`,
    num,
    children: [],
  }) satisfies AknNode;

const chapter = (num: string, heading: string, children: AknNode[]) =>
  ({
    tag: "chapter",
    eId: `chp_${num}`,
    num,
    heading,
    children,
  }) satisfies AknNode;

const general = chapter("I", "KETENTUAN UMUM", [article("1"), article("2")]);

const basis = chapter("II", "LANDASAN", [
  {
    tag: "part",
    eId: "chp_II__part_1",
    children: [article("3"), article("4"), article("4A")],
  },
]);

const text = { body: [general, basis], anchors: {} };
const stops = pasalSequence(text);

const labels = (chosen?: string) =>
  pasalOf(stops, chosen).map(({ label }) => label);

describe(pasalOf, () => {
  it("narrows to the pasal of a BAB, also those under a Bagian of it", () => {
    expect(labels("chp_II")).toStrictEqual(["Pasal 3", "Pasal 4", "Pasal 4A"]);
  });

  it("gives every pasal when no BAB is chosen", () => {
    expect(labels()).toHaveLength(5);
  });
});

describe(rangeOf, () => {
  it.each([
    ["several", stops.slice(2), "Pasal 3–4A"],
    ["one", stops.slice(0, 1), "Pasal 1"],
    ["none", [], undefined],
  ])("names a range of %s", (_, some, range) => {
    expect(rangeOf(some)).toBe(range);
  });
});

describe(chapterChoices, () => {
  it("lists each BAB with its heading and its pasal", () => {
    expect(chapterChoices(text, stops)).toStrictEqual([
      {
        id: "chp_I",
        label: "BAB I",
        heading: "KETENTUAN UMUM",
        range: "Pasal 1–2",
      },
      {
        id: "chp_II",
        label: "BAB II",
        heading: "LANDASAN",
        range: "Pasal 3–4A",
      },
    ]);
  });

  it("offers nothing for a text with a single BAB", () => {
    const single = { body: [general], anchors: {} };

    expect(chapterChoices(single, pasalSequence(single))).toStrictEqual([]);
  });
});
