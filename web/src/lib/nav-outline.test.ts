import { describe, expect, it } from "vitest";

import type { SpanEntry } from "./compare-span.ts";
import type { CompareCell, ComparedPasal } from "./compared-pasal.ts";
import { countsOf, outlineOfChanges } from "./nav-outline.ts";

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

describe(countsOf, () => {
  const cells = [
    { num: "5", href: "#a", mark: "mod" as const },
    { num: "6", href: "#b", mark: "mod" as const },
    { num: "9", href: "#c", mark: "ins" as const },
  ];

  it("counts the pasal of each kind of change that touched any", () => {
    expect(countsOf(cells)).toStrictEqual([
      { mark: "mod", count: 2 },
      { mark: "ins", count: 1 },
    ]);
  });
});
