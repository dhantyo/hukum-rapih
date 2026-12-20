import { describe, expect, it } from "vitest";

import type { LineageEntry, LineageRevision } from "../server/records/topik.ts";
import {
  BEND,
  LABEL_HEIGHT,
  layoutLineage,
  noteWords,
  TimeScale,
} from "./lineage-layout.ts";

const point = (cite: string, date: string) => ({
  u: `/uu/${cite.slice("UU ".length)}/`,
  cite,
  date,
  dateLabel: date,
});

const law = (cite: string, date: string, more: Partial<LineageEntry> = {}) =>
  ({
    ...point(cite, date),
    title: cite,
    level: "c",
    lane: 0,
    inForce: false,
    inTopic: true,
    replaces: [],
    enactedAs: null,
    end: null,
    struck: null,
    revived: null,
    revisions: [],
    ...more,
  }) satisfies LineageEntry;

const revision = (
  cite: string,
  date: string,
  kind: LineageRevision["kind"] = "perubahan"
) => ({ ...point(cite, date), kind, enacted: null }) satisfies LineageRevision;

const placed = (entries: LineageEntry[], cite: string) => {
  const found = layoutLineage(entries).laws.find(
    (each) => each.entry.cite === cite
  );

  if (!found) {
    throw new Error(`${cite} is not drawn`);
  }

  return found;
};

describe("the time axis", () => {
  it("cuts a long stretch with no law down to one shaded gap", () => {
    const scale = new TimeScale(["1960-01-01", "2000-01-01"]);

    expect(scale.cuts()).toHaveLength(1);
    expect(scale.x("2000-01-01") - scale.x("1960-01-01")).toBeLessThan(
      (2000 - 1960) * 32
    );
    expect(scale.ticks().map((tick) => tick.year)).toStrictEqual([1960, 2000]);
  });

  it.each([
    ["2010-01-01", 0],
    ["2011-01-01", 1],
  ])("cuts a gap only when it is longer than ten years (to %s)", (to, cuts) => {
    expect(new TimeScale(["2000-01-01", to]).cuts()).toHaveLength(cuts);
  });
});

describe("a law's line", () => {
  const older = law("UU 1/2000", "2000-01-01", { lane: 1 });

  const newer = law("UU 2/2010", "2010-01-01", {
    inForce: true,
    replaces: [older.u],
  });

  it("stops at the law that replaced it and bends into that law's lane", () => {
    const entries = [older, newer];
    const replaced = placed(entries, "UU 1/2000");
    const replacer = placed(entries, "UU 2/2010");

    expect(replaced.endX).toBe(replacer.x);
    expect(replaced.lineEndX).toBe(replacer.x - BEND);
    expect(layoutLineage(entries).connectors).toStrictEqual([
      {
        outside: false,
        fromY: replaced.lineY,
        toX: replacer.x,
        toY: replacer.lineY,
      },
    ]);
  });

  it("bends in paler from a law outside the topic", () => {
    const entries = [{ ...older, inTopic: false }, newer];

    expect(
      layoutLineage(entries).connectors.map((connector) => connector.outside)
    ).toStrictEqual([true]);
  });

  it("runs on to a later law of the topic rather than an earlier one outside it", () => {
    const outside = law("UU 20/2002", "2002-01-01", {
      lane: 1,
      inTopic: false,
      replaces: [older.u],
    });

    const entries = [{ ...older, lane: 0 }, outside, { ...newer, lane: 0 }];
    const replaced = placed(entries, "UU 1/2000");

    expect(replaced.endX).toBe(placed(entries, "UU 2/2010").x);
    expect(replaced.lineEndX).toBe(replaced.endX);
  });

  it("runs on to the right edge while the law is in force", () => {
    const entries = [older, newer];

    expect(placed(entries, "UU 2/2010").endX).toBe(
      layoutLineage(entries).width
    );
  });

  it("ends at the law that revoked it, or says no end is recorded", () => {
    const revoked = law("UU 3/2000", "2000-01-01", {
      end: point("UU 4/2005", "2005-01-01"),
    });

    const unknown = law("UU 5/2000", "2000-01-01", {
      lane: 1,
      revisions: [revision("UU 6/2003", "2003-01-01")],
    });

    const entries = [revoked, unknown];

    expect(placed(entries, "UU 3/2000").notes.map(noteWords)).toStrictEqual([
      "dicabut oleh UU 4/2005",
    ]);
    expect(placed(entries, "UU 5/2000").notes.map(noteWords)).toStrictEqual([
      "UU 6/2003",
      "tanggal akhir tidak tercatat",
    ]);
  });
});

describe("labels", () => {
  it("stack in tiers when two laws in a lane are too close to share a row", () => {
    const first = law("UU 22/2014", "2014-09-30");
    const second = law("UU 1/2014", "2014-10-02", { replaces: [first.u] });
    const entries = [first, second];

    expect(placed(entries, "UU 22/2014").labelY).toBe(LABEL_HEIGHT);
    expect(placed(entries, "UU 1/2014").labelY).toBe(0);
    expect(placed(entries, "UU 1/2014").lineY).toBe(2 * LABEL_HEIGHT);
  });

  it("put a change that would run into the one before on the next row", () => {
    const changed = law("UU 1/2000", "2000-01-01", {
      inForce: true,
      revisions: [
        revision("UU 2/2001", "2001-01-01"),
        revision("UU 3/2001", "2001-02-01"),
      ],
    });

    expect(
      placed([changed], "UU 1/2000").notes.map((note) => note.row)
    ).toStrictEqual([0, 1]);
  });

  it("keep three changes of one kind in one year one by one", () => {
    const changed = law("UU 1/1950", "1950-01-01", {
      inForce: true,
      revisions: [
        revision("UU 10/2024", "2024-01-01", "sebagian"),
        revision("UU 11/2024", "2024-06-01", "sebagian"),
        revision("UU 12/2024", "2024-12-01", "sebagian"),
      ],
    });

    expect(placed([changed], "UU 1/1950").notes.map(noteWords)).toStrictEqual([
      "UU 10/2024",
      "UU 11/2024",
      "UU 12/2024",
    ]);
  });

  it("fold more than three changes of one kind in one year into one link to the law", () => {
    const changed = law("UU 1/1950", "1950-01-01", {
      inForce: true,
      revisions: [
        revision("UU 10/2024", "2024-01-01", "sebagian"),
        revision("UU 11/2024", "2024-02-01", "sebagian"),
        revision("UU 12/2024", "2024-03-01", "sebagian"),
        revision("UU 13/2024", "2024-04-01", "sebagian"),
        revision("UU 14/2024", "2024-05-01"),
      ],
    });

    const { notes } = placed([changed], "UU 1/1950");

    expect(notes.map(noteWords)).toStrictEqual([
      "4 pencabutan sebagian pada 2024",
      "UU 14/2024",
    ]);
    expect(notes[0].changed).toBe(changed.u);
  });
});

describe("bands", () => {
  it("are left out while every law is of one level", () => {
    const entries = [
      law("UU 1/1990", "1990-01-01"),
      law("UU 2/2000", "2000-01-01", { lane: 1 }),
    ];

    expect(layoutLineage(entries).bands).toStrictEqual([]);
  });

  it("hold each level's lanes under a heading, the height of those lanes", () => {
    const entries = [
      law("UU 1/1990", "1990-01-01"),
      law("PP 1/1995", "1995-01-01", { level: "d", lane: 1 }),
      law("PP 2/2005", "2005-01-01", { level: "d", lane: 2 }),
    ];

    const layout = layoutLineage(entries);
    const [uu, pp] = layout.bands;

    expect(
      layout.bands.map(({ level, fromLane, toLane }) => [
        level,
        fromLane,
        toLane,
      ])
    ).toStrictEqual([
      ["c", 0, 1],
      ["d", 1, 3],
    ]);
    const [first, second] = layout.lanes;

    expect([first.top > uu.top, second.top > pp.top]).toStrictEqual([
      true,
      true,
    ]);
    expect([uu.top + uu.height, first.top + first.height]).toStrictEqual([
      pp.top,
      pp.top,
    ]);
    expect(pp.top + pp.height).toBe(layout.height);
  });
});

describe("MK rulings", () => {
  const ruling = {
    putusan: "1/PUU-I/2003",
    url: "https://example.org/putusan.pdf",
    date: "2013-05-28",
    dateLabel: "28 Mei 2013",
  };

  const old = law("UU 1/1990", "1990-01-01", {
    inForce: true,
    revived: { by: point("UU 2/2010", "2010-01-01"), ruling },
  });

  const struck = law("UU 2/2010", "2010-01-01", {
    replaces: [old.u],
    struck: ruling,
  });

  it("end a struck-down law on the day the ruling was read out", () => {
    const entries = [old, struck];
    const scale = new TimeScale(["1990-01-01", "2010-01-01", ruling.date]);
    const drawn = placed(entries, "UU 2/2010");

    expect([drawn.endX, noteWords(drawn.notes[0])]).toStrictEqual([
      scale.x(ruling.date),
      "dibatalkan oleh Putusan MK 1/PUU-I/2003",
    ]);
  });

  it("draw the law it revived in two pieces, around the struck law in its lane", () => {
    const entries = [old, struck];
    const scale = new TimeScale(["1990-01-01", "2010-01-01", ruling.date]);

    const pieces = layoutLineage(entries).laws.flatMap((each) =>
      each.entry.cite === "UU 1/1990"
        ? [[each.x, each.endX, each.resumed?.putusan, each.last]]
        : []
    );

    expect(pieces).toStrictEqual([
      [scale.x("1990-01-01"), scale.x("2010-01-01"), undefined, false],
      [scale.x(ruling.date), scale.width, ruling.putusan, true],
    ]);
  });
});
