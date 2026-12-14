import { describe, expect, it } from "vitest";

import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import {
  draftSpanEntries,
  runName,
  spanEntries,
  textSource,
} from "./compare-span.ts";
import {
  compareDrafts,
  draftVersions,
  selectColumns,
  compareColumns,
} from "./compare.ts";
import type { CompareCell, ComparedPasal } from "./compared-pasal.ts";
import type { DraftPair, DraftPairRow } from "./pair-records.ts";

const article = (num: string) =>
  ({
    tag: "article",
    eId: `pasal-${num.toLowerCase()}`,
    num,
    children: [{ tag: "p", text: `Isi Pasal ${num}.`, children: [] }],
  }) satisfies AknNode;

const textOf = (...nums: string[]) =>
  ({
    preface: [],
    preamble: [],
    body: [
      {
        tag: "chapter",
        num: "I",
        children: nums.map(article),
      },
    ],
    conclusions: [],
    penjelasan: [],
    anchors: {},
  }) satisfies ReaderText;

const blank = { state: "text", lines: [] } satisfies CompareCell;

const row = (num: string, status: ComparedPasal["status"] = "mod") =>
  ({
    num,
    key: num.toLowerCase(),
    status,
    note: "",
    cells: [blank, blank],
    merged: [],
  }) satisfies ComparedPasal;

const order = (entries: ReturnType<typeof spanEntries>) =>
  entries.map((entry) => {
    if (entry.kind === "chapter") {
      return `#${entry.title}`;
    }

    return entry.kind === "changed"
      ? `~${entry.row.num}`
      : `=${entry.pasal.map((one) => one.num).join(",")}`;
  });

describe(spanEntries, () => {
  it("lists unchanged pasal between changed ones, joined into runs", () => {
    const entries = spanEntries(
      [row("74"), row("75"), row("75A", "ins")],
      textOf("73", "74", "75", "75A", "76", "77", "78"),
      ""
    );

    expect(order(entries)).toStrictEqual([
      "=73",
      "~74",
      "~75",
      "~75A",
      "=76,77,78",
    ]);
  });

  it("puts a pasal the text lacks (added) among the rest by number", () => {
    const entries = spanEntries([row("5A", "ins")], textOf("5", "6"), "");

    expect(order(entries)).toStrictEqual(["=5", "~5A", "=6"]);
  });

  it("keeps a deleted pasal as a changed row in its place", () => {
    const entries = spanEntries([row("6", "del")], textOf("5", "7"), "");

    expect(order(entries)).toStrictEqual(["=5", "~6", "=7"]);
  });

  it("orders 5, 5A, 5B, 6 and 17 as readers expect", () => {
    const entries = spanEntries(
      [row("17"), row("5B", "ins")],
      textOf("6", "5", "5A", "17A"),
      ""
    );

    expect(order(entries)).toStrictEqual(["=5,5A", "~5B", "=6", "~17", "=17A"]);
  });

  it("treats a number named by a row as changed even when the text has it", () => {
    const entries = spanEntries([row("5")], textOf("5"), "");

    expect(order(entries)).toStrictEqual(["~5"]);
  });

  it("narrows both kinds to one number", () => {
    expect(order(spanEntries([row("5")], textOf("5", "6"), "6"))).toStrictEqual(
      ["=6"]
    );
    expect(order(spanEntries([row("5")], textOf("5", "6"), "5"))).toStrictEqual(
      ["~5"]
    );
  });

  it("returns only the rows without a text", () => {
    expect(
      order(spanEntries([row("9"), row("2")], undefined, ""))
    ).toStrictEqual(["~2", "~9"]);
  });

  it("reads each pasal once when the text repeats a number", () => {
    const entries = spanEntries([], textOf("4", "4"), "");

    expect(order(entries)).toStrictEqual(["=4"]);
  });
});

describe(runName, () => {
  it("names one pasal and a range", () => {
    const [run] = spanEntries([], textOf("76", "77", "80"), "");

    expect(run.kind === "same" && runName(run.pasal)).toBe("Pasal 76–80");
    expect(runName(run.kind === "same" ? run.pasal.slice(0, 1) : [])).toBe(
      "Pasal 76"
    );
  });
});

const version = (id: string, date: string) => ({
  id,
  label: id,
  cite: id,
  date,
});

describe(textSource, () => {
  const versions = [
    version("uu_4_2009", "2009-01-12"),
    version("uu_3_2020", "2020-06-10"),
    version("uu_2_2025", "2025-03-19"),
  ];

  const listed = [
    { date: "2009-01-12", href: "/uu/4/2009/", ids: ["uu_4_2009"] },
    {
      date: "2020-06-10",
      href: "/koleksi/minerba/2020-06-10/",
      ids: ["uu_3_2020"],
    },
    { date: "2025-03-19", href: "/koleksi/minerba/", ids: ["uu_2_2025"] },
  ];

  const pick = (chosen: string[], pageDate: string | null) =>
    textSource("minerba", { chosen, versions }, pageDate, listed);

  const pickFrom = (chosen: string[], withText: string[]) =>
    textSource(
      "minerba",
      { chosen, versions },
      null,
      listed.map((entry) =>
        withText.includes(entry.date)
          ? entry
          : { date: entry.date, ids: entry.ids }
      )
    );

  it("uses the page's own text when its version is a column", () => {
    expect(pick(["uu_3_2020", "uu_2_2025"], "2025-03-19")).toStrictEqual({
      from: "page",
    });
  });

  it("falls back to the newest column's version", () => {
    expect(pick(["uu_4_2009", "uu_3_2020"], "2025-03-19")).toStrictEqual({
      from: "collection",
      version: "2020-06-10",
    });
  });

  it("reads the first version from its law", () => {
    expect(pick(["uu_4_2009"], "2025-03-19")).toStrictEqual({
      from: "law",
      path: "/uu/4/2009/",
    });
  });

  it("reads the latest version as latest", () => {
    expect(pick(["uu_4_2009", "uu_2_2025"], "2020-06-10")).toStrictEqual({
      from: "collection",
      version: "latest",
    });
  });

  describe("when the newest column's version has no text", () => {
    it("reads the law of an older column", () => {
      expect(
        pickFrom(["uu_4_2009", "uu_3_2020"], ["2009-01-12"])
      ).toStrictEqual({ from: "law", path: "/uu/4/2009/" });
    });

    it("reads a dated merged version of an older column", () => {
      expect(
        pickFrom(["uu_3_2020", "uu_2_2025"], ["2020-06-10"])
      ).toStrictEqual({ from: "collection", version: "2020-06-10" });
    });

    it("has no source when no column has text", () => {
      expect(
        pickFrom(["uu_4_2009", "uu_3_2020"], ["2025-03-19"])
      ).toBeUndefined();
    });

    it("still prefers the newest column that has text", () => {
      expect(
        pickFrom(
          ["uu_4_2009", "uu_3_2020", "uu_2_2025"],
          ["2009-01-12", "2020-06-10"]
        )
      ).toStrictEqual({ from: "collection", version: "2020-06-10" });
    });
  });

  it("finds a column whose date differs from its row's date", () => {
    const shifted = [
      { date: "2008-04-21", href: "/uu/4/2009/", ids: ["uu_4_2009"] },
      {
        date: "2016-11-25",
        href: "/koleksi/minerba/",
        ids: ["uu_3_2020"],
      },
    ];

    const comparison = { chosen: ["uu_4_2009", "uu_3_2020"], versions };

    expect(textSource("minerba", comparison, null, shifted)).toStrictEqual({
      from: "collection",
      version: "latest",
    });
    expect(
      textSource("minerba", comparison, "2016-11-25", shifted)
    ).toStrictEqual({ from: "page" });
  });

  it("lets a row that stands for two laws cover either column", () => {
    const both = [
      {
        date: "2025-03-19",
        href: "/koleksi/minerba/",
        ids: ["uu_3_2020", "uu_2_2025"],
      },
    ];

    for (const id of ["uu_3_2020", "uu_2_2025"]) {
      expect(
        textSource("minerba", { chosen: [id], versions }, null, both)
      ).toStrictEqual({ from: "collection", version: "latest" });
    }
  });

  it("has no source without columns, and reads a law when the page has no date", () => {
    expect(pick([], null)).toBeUndefined();
    expect(pick(["uu_4_2009"], null)).toStrictEqual({
      from: "law",
      path: "/uu/4/2009/",
    });
  });
});

const pairOf = (...nums: string[]) => ({
  pasal: nums.map((num) => ({
    num,
    before: "text" as const,
    after: "text" as const,
    lines: [],
  })),
});

describe("spanEntries over compareColumns", () => {
  const listedVersions = [
    { id: "a", label: "a", cite: "A", date: null, gap: 0 },
    { id: "b", label: "b", cite: "B", date: null, gap: 0 },
    { id: "c", label: "c", cite: "C", date: null, gap: 0 },
  ];

  const text = textOf("1", "2", "3", "4", "5");

  it("lists every other pasal as unchanged", () => {
    const { rows } = compareColumns(
      listedVersions,
      { requested: true, unknown: false, columns: [0, 2] },
      pairOf("3")
    );

    expect(order(spanEntries(rows, text, ""))).toStrictEqual([
      "=1,2",
      "~3",
      "=4,5",
    ]);
  });
});

const billRow = (
  num: string,
  status: DraftPairRow["status"],
  more: Partial<DraftPairRow> = {}
) =>
  ({
    anchor: `b-art_${num}`,
    status,
    renumbered: false,
    moved: false,
    weak: false,
    a: status === "ins" ? undefined : { label: `Pasal ${num}` },
    b: status === "del" ? undefined : { label: `Pasal ${num}` },
    lines: [],
    ...more,
  }) satisfies DraftPairRow;

const billText = (...nums: string[]) =>
  ({
    ...textOf(),
    body: nums.map((num) => ({
      ...article(num),
      eId: `art_${num}`,
    })),
  }) satisfies ReaderText;

const billEntries = (
  rows: DraftPairRow[],
  text: ReaderText | undefined,
  pasal = ""
) => {
  const versions = draftVersions([
    { id: "a", type: "draft", date: "2023-05", hasText: true },
    { id: "b", type: "draft-final", date: "2026-11", hasText: true },
  ]);

  const pair = { rows } satisfies DraftPair;

  const { rows: compared } = compareDrafts(
    versions,
    selectColumns(["a", "b"], { v: "a,b" }),
    pair
  );

  return draftSpanEntries(compared, text, pasal);
};

describe(draftSpanEntries, () => {
  it("keeps the pair file's order, with the same pasal as runs between the rows that changed", () => {
    const entries = billEntries(
      [
        billRow("1", "same"),
        billRow("2", "same"),
        billRow("3", "mod"),
        billRow("4", "same"),
        billRow("5", "ins"),
        billRow("9", "del"),
      ],
      billText("1", "2", "3", "4", "5")
    );

    expect(order(entries)).toStrictEqual(["=1,2", "~3", "=4", "~5", "~9"]);
  });

  it("draws a pasal whose number changed but not its words as a row", () => {
    const entries = billEntries(
      [
        billRow("1", "same"),
        billRow("2", "same", {
          renumbered: true,
          a: { label: "Pasal 7" },
        }),
      ],
      billText("1", "2")
    );

    expect(order(entries)).toStrictEqual(["=1", "~2"]);
  });

  it("keeps the BAB of a pasal that is not drawn, and a BAB ends a run", () => {
    const entries = billEntries(
      [
        billRow("1", "same", { chapter: "BAB I" }),
        billRow("2", "same", { chapter: "BAB II" }),
        billRow("3", "same"),
      ],
      billText("1", "2", "3")
    );

    expect(order(entries)).toStrictEqual(["#BAB I", "=1", "#BAB II", "=2,3"]);
  });

  it("lists only the rows that are drawn until a text is read", () => {
    const entries = billEntries(
      [billRow("1", "same"), billRow("2", "mod")],
      undefined
    );

    expect(order(entries)).toStrictEqual(["~2"]);
  });

  it("narrows to one number and leaves the BAB out", () => {
    const rows = [
      billRow("1", "same", { chapter: "BAB I" }),
      billRow("2", "mod"),
    ];

    expect(order(billEntries(rows, billText("1", "2"), "1"))).toStrictEqual([
      "=1",
    ]);
  });

  it("finds a renumbered pasal by the number of either column", () => {
    const rows = [
      billRow("1", "same"),
      billRow("2", "same", { renumbered: true, a: { label: "Pasal 7" } }),
      billRow("7", "mod"),
    ];

    const text = billText("1", "2", "7");

    expect(order(billEntries(rows, text, "7"))).toStrictEqual(["~2", "~7"]);
    expect(order(billEntries(rows, text, "2"))).toStrictEqual(["~2"]);
    expect(order(billEntries(rows, text, "3"))).toStrictEqual([]);
  });

  it("names a pasal of a run by the address of its row", () => {
    const [run] = billEntries([billRow("1", "same")], billText("1"));

    expect(run).toMatchObject({
      kind: "same",
      pasal: [{ num: "1", key: "b-art_1" }],
    });
  });
});
