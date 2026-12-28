import { describe, expect, it } from "vitest";

import type { SpanEntry } from "./compare-span.ts";
import type { CompareCell, ComparedPasal } from "./compared-pasal.ts";
import {
  countsOf,
  outlineOfChanges,
  outlineOfStops,
  outlineOfText,
  rangeOf,
} from "./nav-outline.ts";

const blank = { state: "text", lines: [] } satisfies CompareCell;

const changed = (num: string, status: ComparedPasal["status"] = "mod") =>
  ({
    kind: "changed",
    row: {
      num,
      key: num.toLowerCase(),
      status,
      note: "",
      cells: [blank, blank],
    },
  }) satisfies SpanEntry;

const chapter = (id: string, title: string) =>
  ({ kind: "chapter", id, title }) satisfies SpanEntry;

const same = (num: string) =>
  ({
    kind: "same",
    pasal: [{ num, key: num, node: { tag: "article", children: [] } }],
  }) satisfies SpanEntry;

describe(outlineOfChanges, () => {
  it("lists the changed pasal under their BAB and leaves out a BAB with none", () => {
    const { chapters, loose } = outlineOfChanges([
      chapter("chp_I", "BAB I"),
      same("1"),
      chapter("chp_II", "BAB II"),
      changed("5"),
      same("6"),
      changed("7A", "ins"),
      chapter("chp_III", "BAB III"),
      same("8"),
    ]);

    expect(loose).toStrictEqual([]);
    expect(
      chapters.map((one) => [one.id, one.cells.map((cell) => cell.num)])
    ).toStrictEqual([["chp_II", ["5", "7A"]]]);
  });

  it("leaves the part out of a number that stands under it", () => {
    const { chapters } = outlineOfChanges([
      chapter("chp_nn_1", ""),
      changed("IV (Aturan Peralihan)", "del"),
    ]);

    expect(chapters[0].cells).toMatchObject([
      { num: "IV", href: "#pasal-iv (aturan peralihan)" },
    ]);
  });

  it("points each pasal at the row the list draws and marks how it changed", () => {
    const { chapters } = outlineOfChanges([
      chapter("bab-1", "BAB I"),
      changed("17A", "del"),
    ]);

    expect(chapters[0].cells).toStrictEqual([
      { num: "17A", href: "#pasal-17a", mark: "del" },
    ]);
  });

  it("keeps the pasal of a list with no BAB together", () => {
    const { chapters, loose } = outlineOfChanges([
      changed("1"),
      same("2"),
      changed("3"),
    ]);

    expect(chapters).toStrictEqual([]);
    expect(loose.map((cell) => cell.num)).toStrictEqual(["1", "3"]);
  });
});

const article = (num: string) => ({
  tag: "article",
  eId: `art_${num}`,
  num,
  children: [],
});

describe(outlineOfText, () => {
  const text = {
    body: [
      {
        tag: "chapter",
        eId: "chp_I",
        num: "I",
        heading: "KETENTUAN UMUM",
        children: [article("1"), article("2")],
      },
    ],
    anchors: { art_1: "pasal-1" },
    opening: false,
    closing: false,
    explanation: false,
  };

  it("reads the BAB with their heading and their pasal", () => {
    const { chapters, loose } = outlineOfText(text);

    expect(loose).toStrictEqual([]);
    expect(chapters).toStrictEqual([
      {
        id: "chp_I",
        label: "BAB I",
        heading: "KETENTUAN UMUM",
        cells: [
          { num: "1", href: "#pasal-1" },
          { num: "2", href: "#art_2" },
        ],
      },
    ]);
  });
});

describe("a range and the counts", () => {
  const cells = [
    { num: "5", href: "#a", mark: "mod" as const },
    { num: "6", href: "#b", mark: "mod" as const },
    { num: "9", href: "#c", mark: "ins" as const },
  ];

  it("names the first and the last pasal", () => {
    expect(rangeOf(cells)).toBe("Pasal 5–9");
    expect(rangeOf(cells.slice(0, 1))).toBe("Pasal 5");
    expect(rangeOf([])).toBe("");
  });

  it("counts the pasal of each kind of change that touched any", () => {
    expect(countsOf(cells)).toStrictEqual([
      { mark: "mod", count: 2 },
      { mark: "ins", count: 1 },
    ]);
  });
});

describe(outlineOfStops, () => {
  const under = [
    { tag: "chapter", eId: "chp_I", num: "I", heading: "UMUM", children: [] },
  ];

  it("leads each pasal, and each BAB by its first, to a page of its own", () => {
    const outline = outlineOfStops(
      [
        { key: "1", eId: "art_1", label: "Pasal 1", under: [] },
        { key: "2", eId: "chp_I__art_2", label: "Pasal 2", under },
        { key: "2a", eId: "chp_I__art_2A", label: "Pasal 2A", under },
      ],
      "/uu/4/2009/asli/"
    );

    expect(outline).toStrictEqual({
      chapters: [
        {
          id: "chp_I",
          label: "BAB I",
          heading: "UMUM",
          href: "/uu/4/2009/asli/pasal/2/",
          cells: [
            { num: "2", href: "/uu/4/2009/asli/pasal/2/" },
            { num: "2A", href: "/uu/4/2009/asli/pasal/2a/" },
          ],
        },
      ],
      loose: [{ num: "1", href: "/uu/4/2009/asli/pasal/1/" }],
    });
  });

  it("keeps the heading of a pasal with no number", () => {
    const { loose } = outlineOfStops(
      [{ key: "art_nn_1", eId: "art_nn_1", label: "Pasal Penutup", under: [] }],
      "/pp/45/1958/"
    );

    expect(loose[0].num).toBe("Pasal Penutup");
  });
});
