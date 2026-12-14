import { readFileSync } from "node:fs";

import * as v from "valibot";
import { describe, expect, it } from "vitest";

import { compareDrafts, draftVersions, selectColumns } from "./compare.ts";
import { draftPairFile } from "./pair-records.ts";

const raw: unknown = JSON.parse(
  readFileSync(new URL("draft-pair.fixture.json", import.meta.url), "utf-8")
);

const pair = v.parse(draftPairFile, raw);

const counted = v.parse(
  v.object({
    counts: v.object({
      sama: v.number(),
      berubah: v.number(),
      baru: v.number(),
      dihapus: v.number(),
      renumbered: v.number(),
      moved: v.number(),
    }),
  }),
  raw
).counts;

const documents = [
  { id: "newer", type: "draft-final", date: "2026-11-19", hasText: true },
  { id: "no-text", type: "dim", date: "2026-11-05", hasText: false },
  { id: "older", type: "draft", date: "2023-05", hasText: true },
];

const versions = draftVersions(documents);

const compare = (request: string) =>
  compareDrafts(
    versions,
    selectColumns(
      versions.map((version) => version.id),
      { v: request }
    ),
    pair
  );

const struck = (cell: {
  renumbered?: boolean;
  lines: { renumbered?: boolean }[];
}) => ({
  label: cell.renumbered === true,
  lines: cell.lines.map((line) => line.renumbered === true),
});

const count = (rows: { status: string }[], status: string) =>
  rows.filter((row) => row.status === status).length;

describe(draftVersions, () => {
  it("lists the documents that have text, oldest first, named as the bill names them", () => {
    expect(versions.map((version) => version.id)).toStrictEqual([
      "older",
      "newer",
    ]);
    expect(versions[0]).toMatchObject({
      label: "Draf RUU",
      cite: "Draf RUU (Mei 2023)",
      date: "2023-05",
    });
  });
});

describe(compareDrafts, () => {
  it("has a row for every pasal of a real published pair, and as many of each status as the pipeline counted", () => {
    const { rows } = compare("older,newer");

    expect(rows).toHaveLength(
      counted.sama + counted.berubah + counted.baru + counted.dihapus
    );
    expect(count(rows, "same")).toBe(counted.sama);
    expect(count(rows, "mod")).toBe(counted.berubah);
    expect(count(rows, "ins")).toBe(counted.baru);
    expect(count(rows, "del")).toBe(counted.dihapus);
  });

  it("flags as many rows renumbered and moved as the pipeline counted", () => {
    const { rows } = compare("older,newer");

    expect(rows.filter((row) => row.renumbered === true)).toHaveLength(
      counted.renumbered
    );
    expect(rows.filter((row) => row.moved === true)).toHaveLength(
      counted.moved
    );
  });

  it("keeps the pair file's order and gives every row an address of its own", () => {
    const { rows } = compare("older,newer");

    expect(rows.map((row) => row.key)).toStrictEqual(
      pair.rows.map((row) => row.anchor)
    );
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
  });

  it("puts each document's pasal label in its column, whichever side it is on", () => {
    const renumbered = pair.rows.findIndex(
      (row) => row.renumbered && row.a?.label !== row.b?.label
    );

    const [left, right] = compare("older,newer").rows[renumbered].cells;

    const [swappedLeft, swappedRight] =
      compare("newer,older").rows[renumbered].cells;

    expect([left.label, right.label]).toStrictEqual([
      pair.rows[renumbered].a?.label,
      pair.rows[renumbered].b?.label,
    ]);
    expect([swappedLeft.label, swappedRight.label]).toStrictEqual([
      right.label,
      left.label,
    ]);
  });

  it("strikes the older document's label and line number, whichever column it is in", () => {
    const index = pair.rows.findIndex(
      (row) =>
        row.renumbered &&
        row.a?.label !== row.b?.label &&
        row.lines.some(
          (line) =>
            line.a?.num !== undefined &&
            line.b?.num !== undefined &&
            line.a.num !== line.b.num
        )
    );

    const [left, right] = compare("older,newer").rows[index].cells;

    const [swappedLeft, swappedRight] =
      compare("newer,older").rows[index].cells;

    expect([struck(left).label, struck(right).label]).toStrictEqual([
      true,
      false,
    ]);
    expect(struck(left).lines).toContain(true);
    expect(struck(right).lines).not.toContain(true);
    expect(struck(swappedRight)).toStrictEqual(struck(left));
    expect(struck(swappedLeft)).toStrictEqual(struck(right));
  });

  it("says in the column that lacks a pasal that it does, and keeps the other's text", () => {
    const { rows } = compare("older,newer");
    const removed = rows.find((row) => row.status === "del");
    const added = rows.find((row) => row.status === "ins");

    expect(removed?.cells[0].state).toBe("text");
    expect(removed?.cells[1]).toMatchObject({ state: "absent" });
    expect(removed?.note).toBe(
      "Draf RUU Final (19 November 2026): pasal ini tidak ada"
    );
    expect(added?.cells[0].state).toBe("absent");
    expect(added?.note).toBe("Draf RUU (Mei 2023): pasal ini belum ada");
  });

  it("points a line that has no partner to its counterpart elsewhere, in the version that holds it", () => {
    const { rows } = compare("older,newer");

    const removed = rows.find((row) =>
      row.cells[0].lines.some((line) => line.ref !== undefined)
    );

    const ref = removed?.cells[0].lines.find(
      (line) => line.ref !== undefined
    )?.ref;

    expect(ref).toStrictEqual({
      label: "Pasal 7",
      version: "2026",
      anchor: "b-chp_III__art_7",
    });
    expect(
      removed?.cells[1].lines.every((line) => line.ref === undefined)
    ).toBeTruthy();
  });

  it("gives a pasal renumbered without its words changed a different label in each column and only unchanged lines", () => {
    const row = compare("older,newer").rows.find(
      (candidate) =>
        candidate.status === "same" && candidate.renumbered === true
    );

    expect(row?.cells[0].label).not.toBe(row?.cells[1].label);
    expect(
      row?.cells[0].lines.every((line) => line.kind === "same")
    ).toBeTruthy();
  });

  it("shows no pasal when no comparison is asked", () => {
    expect(
      compareDrafts(versions, selectColumns([], {}), pair).rows
    ).toStrictEqual([]);
  });
});
