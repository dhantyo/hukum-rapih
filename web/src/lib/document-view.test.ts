import { describe, expect, it } from "vitest";

import type { DraftBill } from "../server/records/draft.ts";
import { billView } from "./bill-view.ts";
import type { Collection, CollectionComparisonView } from "./collections.ts";
import type { PublishedComparison } from "./compare.ts";
import { namedIn, ofKind } from "./document-view.ts";
import type { OutlinedDraftText } from "./drafts.ts";
import { lawView } from "./law-view.ts";
import type { OutlinedLaw } from "./laws.ts";
import { mergedView } from "./merged-view.ts";
import type { TextOutline } from "./text-outline.ts";
import { COMPARE_LABEL } from "./version-pair.ts";

const outline: TextOutline = {
  body: [],
  anchors: {},
  opening: true,
  closing: true,
  explanation: false,
};

const family: NonNullable<OutlinedLaw["family"]> = {
  slug: "ite",
  name: "ITE",
  named: true,
  isBase: true,
  role: "pokok",
  comparable: true,
  latestHref: "/koleksi/ite/",
  steps: [],
  versions: [
    {
      kind: "point",
      label: "UU 11/2008",
      date: "2008-04-21",
      href: "/uu/11/2008/asli/",
      inForce: false,
      here: true,
      made: true,
    },
    {
      kind: "missing",
      label: "UU 19/2016",
      date: "2016-11-25",
      inForce: false,
      here: false,
      made: false,
    },
  ],
};

const law: OutlinedLaw = {
  path: "/uu/11/2008/",
  title:
    "Undang-Undang Nomor 11 Tahun 2008 tentang Informasi dan Transaksi Elektronik",
  subject: "Informasi dan Transaksi Elektronik",
  shortName: "UU ITE",
  cite: "UU 11/2008",
  year: 2008,
  status: "berlaku",
  statusLabel: "Berlaku",
  date: "2008-04-21",
  place: "Jakarta",
  official: "Presiden",
  initiator: null,
  amendmentCount: 2,
  source: "https://peraturan.bpk.go.id/Details/37589",
  sourceName: "BPK",
  pdf: "https://example.org/uu-11-2008.pdf",
  text: outline,
  lampiran: ["Lampiran I"],
  revokedBy: [],
  relations: [],
  family,
};

const link = (cite: string, verb: string) => ({
  label: `${cite} tentang X`,
  href: `/uu/${cite.slice(3)}/`,
  verb,
  count: 0,
  history: false,
});

describe(namedIn, () => {
  const laws = [
    { label: "UU 2/2020", href: "/uu/2/2020/" },
    { label: "UU 1/2020", href: "/uu/1/2020/" },
    { label: "UU 3/2020" },
    { label: "UU 4/2020", href: "/uu/4/2020/" },
  ];

  it("names the laws a label holds, in the order it holds them, and only those with a link", () => {
    expect(
      namedIn("Setelah UU 1/2020 dan UU 2/2020 dan UU 3/2020", laws)
    ).toStrictEqual([
      { label: "UU 1/2020", href: "/uu/1/2020/" },
      { label: "UU 2/2020", href: "/uu/2/2020/" },
    ]);
  });

  it("names none for a label that holds no law", () => {
    expect(namedIn("Teks asli", laws)).toBeUndefined();
  });
});

describe(lawView, () => {
  it("shows a law as its own page: crumbs, heading, status and strip", () => {
    const view = lawView(law);

    expect(view.crumbs).toStrictEqual([
      { href: "/peraturan/", label: "Peraturan" },
      { href: "/peraturan/?tahun=2008", label: "2008" },
      { label: "UU 11/2008" },
    ]);
    expect(view.jenis.prefix).toBe("/uu");
    expect(view.eyebrow).toBe(law.title);
    expect(view.title).toBe("Informasi dan Transaksi Elektronik");
  });

  it("names the kind of a Perppu from its path, as the table does", () => {
    const view = lawView({
      ...law,
      path: "/perppu/2/2022/",
      cite: "Perppu 2/2022",
      family: undefined,
    });

    expect(view.jenis).toMatchObject({
      prefix: "/perppu",
      label: "Peraturan Pemerintah Pengganti Undang-Undang",
    });
    expect(view.crumbs[0]).toStrictEqual({
      href: "/peraturan/",
      label: "Peraturan",
    });
    expect(view.crumbs.at(-1)).toStrictEqual({ label: "Perppu 2/2022" });
  });

  it("says where a law stands and strips its versions", () => {
    const view = lawView(law);

    expect(view.status).toMatchObject({
      kind: "status",
      state: "berlaku",
      notes: [],
    });
    expect(view.status).not.toHaveProperty("changed");
    expect(view.status).not.toHaveProperty("generated");
    expect(view.versions).toMatchObject({
      base: "/uu/11/2008/",
      merged: false,
    });
    expect(view.versions?.versions.map((entry) => entry.missing)).toStrictEqual(
      [false, true]
    );
  });

  it("offers an amending law's page a comparison of its base law before and after the version it made, by the ids the record names", () => {
    const amending = (ids: [string | undefined, string | undefined]) =>
      ({
        ...law,
        path: "/uu/2/2015/",
        family: {
          ...family,
          isBase: false,
          steps: [{ kind: "pokok", label: "UU 11/2008", href: "/uu/11/2008/" }],
          versions: family.versions.map((version, index) => ({
            ...version,
            made: index === 1,
            compareId: ids[index],
          })),
        },
      }) satisfies OutlinedLaw;

    expect(
      lawView(amending(["uu_11_2008", "perppu_2_2014"])).versions?.compare
    ).toStrictEqual({
      href: "/uu/11/2008/bandingkan/?v=uu_11_2008,perppu_2_2014",
      label: "Bandingkan",
    });
    expect(
      lawView(amending(["uu_11_2008", undefined])).versions?.compare
    ).toBeUndefined();
    expect(lawView(law).versions?.compare).toBeUndefined();
  });

  it("lists the laws it revoked and the laws that revoked it under Hubungan, each a link, and drops the block when there are none", () => {
    const view = lawView({
      ...law,
      relations: [link("UU 5/2008", "mencabut"), link("UU 3/2003", "mencabut")],
      revokedBy: [
        { label: "UU 8/2031 tentang X", href: "/uu/8/2031/", date: null },
      ],
    });

    expect(view.related[1]).toStrictEqual({
      kind: "facts",
      title: "Hubungan",
      facts: [
        { label: "Mencabut", value: "UU 5/2008", href: "/uu/5/2008/" },
        { label: "Mencabut", value: "UU 3/2003", href: "/uu/3/2003/" },
        { label: "Dicabut oleh", value: "UU 8/2031", href: "/uu/8/2031/" },
      ],
    });
    expect(
      lawView(law).related.map((section) => ofKind(section, "facts")?.title)
    ).toStrictEqual(["Keterangan", "Sumber"]);
  });

  it("keeps 'Undang-undang pokok' on an amending law's page and leaves out the 'Mengubah' line that names the same law", () => {
    const view = lawView({
      ...law,
      path: "/uu/1/2024/",
      relations: [link("UU 11/2008", "mengubah")],
      family: {
        ...family,
        isBase: false,
        steps: [
          { kind: "pokok", label: "UU 11/2008", href: "/uu/11/2008/" },
          { kind: "perubahan", label: "UU 1/2024", href: "/uu/1/2024/" },
        ],
      },
    });

    expect(view.related[1]).toStrictEqual({
      kind: "facts",
      title: "Hubungan",
      facts: [
        {
          label: "Undang-undang pokok",
          value: "UU 11/2008",
          href: "/uu/11/2008/",
        },
      ],
    });
  });

  it("drops 'Undang-undang pokok' when it points at the page being read", () => {
    const view = lawView({
      ...law,
      family: {
        ...family,
        steps: [{ kind: "pokok", label: "UU 11/2008", href: "/uu/11/2008/" }],
      },
    });

    expect(view.related.map((s) => ofKind(s, "facts")?.title)).toStrictEqual([
      "Keterangan",
      "Sumber",
    ]);
  });

  it("names the law that repealed it as the reason in the status, not as a note", () => {
    const view = lawView({
      ...law,
      status: "tidak_berlaku",
      statusLabel: "Tidak berlaku",
      revokedBy: [
        {
          label: "UU 8/2012 tentang Pemilihan Umum",
          href: "/uu/8/2012/",
          date: null,
        },
      ],
    });

    expect(view.status).toMatchObject({
      state: "tidak_berlaku",
      label: "Tidak berlaku",
      revokedBy: [{ label: "UU 8/2012", href: "/uu/8/2012/" }],
      notes: [],
    });
  });

  it("names the amending law on each point of the strip, and the original by its own label", () => {
    const view = lawView({
      ...law,
      family: {
        ...family,
        steps: [
          { kind: "perubahan", label: "UU 19/2016", href: "/uu/19/2016/" },
        ],
      },
    });

    expect(view.versions?.versions.map((entry) => entry.by)).toStrictEqual([
      undefined,
      [{ label: "UU 19/2016", href: "/uu/19/2016/" }],
    ]);
  });

  it("puts the contents in the panel, the facts beside the text, and the text in the body", () => {
    const view = lawView({
      ...law,
      relations: [link("UU 5/2008", "mencabut")],
    });

    expect(view.panel.label).toBe("Daftar isi");
    expect(view.panel.sections.map((section) => section.kind)).toStrictEqual([
      "toc",
    ]);
    expect(
      view.related.map((section) => ofKind(section, "facts")?.title)
    ).toStrictEqual(["Keterangan", "Hubungan", "Sumber"]);
    expect(view.body).toStrictEqual({
      kind: "law-text",
      path: "/uu/11/2008/",
    });
    expect(view.comparing).toBeFalsy();
  });

  it("says why a law without text has none, and leaves the contents out", () => {
    const view = lawView({
      ...law,
      text: null,
      missingText: "ocr",
      relations: [link("UU 5/2008", "mencabut")],
      family: undefined,
    });

    expect(view.body).toStrictEqual({
      kind: "missing",
      reason: "ocr",
      pdf: "https://example.org/uu-11-2008.pdf",
    });
    expect(view.panel.sections).toStrictEqual([]);
    expect(view.related).toHaveLength(3);
    expect(view.text).toBeUndefined();
    expect(view.versions).toBeUndefined();
  });
});

const collection: Collection = {
  slug: "ite",
  version: "latest",
  name: "ITE",
  named: true,
  title: "Informasi dan Transaksi Elektronik",
  path: "/uu/11/2008/",
  comparedIds: ["uu_11_2008", "uu_1_2024"],
  relations: [],
  revokedBy: [],
  merged: {
    date: "2024-01-02",
    title: "UU ITE",
    baseTitle: "Undang-Undang Nomor 11 Tahun 2008",
    status: { key: "berlaku", label: "Berlaku" },
    amended: 2,
    base: { label: "UU 11/2008", href: "/uu/11/2008/" },
    amendments: [{ label: "UU 1/2024", href: "/uu/1/2024/" }],
    amendedBy: [
      { label: "UU 1/2024", href: "/uu/1/2024/" },
      { label: "UU 3/2030", href: "/uu/3/2030/" },
      { label: "UU 9/2031" },
    ],
    versions: [
      {
        label: "UU 11/2008",
        date: "2008-04-21",
        href: "/uu/11/2008/asli/",
        missing: false,
        inForce: false,
        ids: ["uu_11_2008"],
      },
      {
        label: "Setelah UU 1/2024",
        date: "2024-01-02",
        href: "/uu/11/2008/",
        missing: false,
        inForce: true,
        ids: ["uu_11_2008", "uu_1_2024"],
      },
    ],
    incomplete: false,
    missing: 0,
    unreadable: [],
    unapplied: [],
    text: outline,
  },
};

const comparison: CollectionComparisonView = {
  release: "r1",
  versions: [
    {
      id: "uu_11_2008",
      label: "UU 11/2008",
      cite: "UU 11/2008",
      date: "2008-04-21",
    },
    {
      id: "uu_1_2024",
      label: "UU 1/2024",
      cite: "UU 1/2024",
      date: "2024-01-02",
    },
  ],
  unknown: false,
  chosen: ["uu_11_2008", "uu_1_2024"],
  rows: [],
  gap: 0,
} satisfies PublishedComparison;

const reading = { at: "text", comparable: true } as const;

describe(mergedView, () => {
  it("shows a merged text on its base law's address, generated and dated", () => {
    const view = mergedView(collection, {
      at: "text",
      comparable: true,
      lampiran: { law: "/uu/11/2008/", names: [] },
    });

    expect(view.crumbs).toStrictEqual([
      { href: "/peraturan/", label: "Peraturan" },
      { href: "/peraturan/?tahun=2008", label: "2008" },
      { label: "UU 11/2008" },
    ]);
    expect(view.title).toBe("UU ITE");
    expect(view.subtitle).toBe("Informasi dan Transaksi Elektronik");
  });

  it("says only the state of a merged text, on a strip that knows where it is", () => {
    const view = mergedView(collection, reading);

    expect(view.status).toStrictEqual({
      kind: "status",
      state: "berlaku",
      label: "Berlaku",
      revokedBy: [],
      notes: [],
    });
    expect(view.versions?.versions.map((entry) => entry.here)).toStrictEqual([
      false,
      true,
    ]);
    expect(view.versions).toMatchObject({ merged: true, base: "/uu/11/2008/" });
    expect(view.body.kind).toBe("merged-text");
  });

  it("gives the reason a merged text is not in force: the laws that repealed its base law", () => {
    const view = mergedView(
      {
        ...collection,
        revokedBy: [
          { label: "UU 8/2012 tentang X", href: "/uu/8/2012/", date: null },
        ],
      },
      reading
    );

    expect(view.status).toMatchObject({
      revokedBy: [{ label: "UU 8/2012", href: "/uu/8/2012/" }],
    });
    expect(ofKind(view.related[0], "facts")?.facts).toStrictEqual([
      { label: "Dicabut oleh", value: "UU 8/2012", href: "/uu/8/2012/" },
    ]);
  });

  it("keeps the contents in the panel", () => {
    const view = mergedView(collection, reading);

    expect(view.panel.sections.map((section) => section.kind)).toStrictEqual([
      "toc",
    ]);
  });

  it("links an amending law on the strip's point that names it", () => {
    const view = mergedView(collection, reading);

    expect(view.versions?.versions.map((entry) => entry.by)).toStrictEqual([
      undefined,
      [{ href: "/uu/1/2024/", label: "UU 1/2024" }],
    ]);
  });

  it("says under Hubungan which laws the base law revoked, and shows no block when there are none", () => {
    expect(mergedView(collection, reading).related).toStrictEqual([]);
    expect(
      mergedView(
        {
          ...collection,
          relations: [link("UU 4/1999", "mencabut")],
        },
        reading
      ).related
    ).toStrictEqual([
      {
        kind: "facts",
        title: "Hubungan",
        facts: [{ label: "Mencabut", value: "UU 4/1999", href: "/uu/4/1999/" }],
      },
    ]);
  });

  it("offers the reading page one button, against the original, only where it can compare", () => {
    const view = mergedView(collection, reading);

    expect(view.versions?.compare).toStrictEqual({
      href: "/uu/11/2008/bandingkan/?v=uu_11_2008,uu_1_2024",
      label: COMPARE_LABEL,
    });
    expect(
      mergedView(collection, { at: "text", comparable: false }).versions
        ?.compare
    ).toBeUndefined();
  });

  it("gives every point with text the id its version has in the comparison, and none to one the comparison lacks", () => {
    const view = mergedView(
      { ...collection, comparedIds: ["uu_1_2024"] },
      reading
    );

    expect(view.versions?.versions.map((entry) => entry.id)).toStrictEqual([
      undefined,
      "uu_1_2024",
    ]);
    expect(view.versions?.compare).toBeUndefined();
  });

  it("makes a comparison page: its crumb, the changes in the panel, both versions chosen on the strip", () => {
    const view = mergedView(collection, { at: "comparison", comparison });

    expect(view.crumbs.slice(-2)).toStrictEqual([
      { href: "/uu/11/2008/", label: "UU 11/2008" },
      { label: "Bandingkan" },
    ]);
    expect(view).toMatchObject({
      comparing: true,
      panel: { label: "Yang berubah" },
      body: { kind: "merged-compare" },
    });
    expect(view.versions).toMatchObject({
      chosen: ["uu_11_2008", "uu_1_2024"],
      compare: undefined,
    });
    expect(view.body).toMatchObject({
      options: [
        { value: "uu_11_2008", name: "UU 11/2008 · 21 April 2008" },
        { value: "uu_1_2024", name: "UU 1/2024 · 2 Januari 2024" },
      ],
    });
    expect(view.versions?.versions.some((entry) => entry.here)).toBeFalsy();
  });

  it("makes the same page while the comparison is fetched: the layout and the panel are there, the body waits", () => {
    const view = mergedView(collection, { at: "comparison" });

    expect(view.comparing).toBeTruthy();
    expect(view.panel.sections.map((section) => section.kind)).toStrictEqual([
      "changes",
    ]);
    expect(view.body.kind).toBe("compare-pending");
    expect(view.versions?.chosen).toBeUndefined();
  });
});

const document = (id: string, date: string, hasText: boolean) => ({
  id,
  type: "draft",
  date,
  provenance: "official" as const,
  source_url: null,
  hasText,
});

const bill: DraftBill = {
  name: "RUU Perampasan Aset",
  title: "RUU tentang Perampasan Aset",
  initiator: "DPR",
  enacted_as: null,
  stages: [
    { stage: "surat_presiden", date: "2023-05-04" },
    { stage: "pembicaraan_tingkat_ii", date: "2026-11-19" },
  ],
  documents: [
    document("newer", "2026-11-19", true),
    document("older", "2023-05", true),
    document("lost", "2024-01", false),
  ],
};

const drafted = (id: string) =>
  ({
    name: bill.name,
    title: bill.title,
    document: document(id, "2026-11-19", true),
    comparable: [{ id: "older", type: "draft", date: "2023-05" }],
    text: outline,
  }) satisfies OutlinedDraftText;

describe(billView, () => {
  it("shows the newest document's text at the bill's address, stages and documents beside it", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill,
      newest: drafted("newer"),
    });

    expect(view.crumbs).toStrictEqual([
      { href: "/peraturan/?jenis=ruu", label: "Sedang dibahas" },
      { label: "RUU Perampasan Aset" },
    ]);
    expect(view.eyebrow).toBe("Rancangan Undang-Undang");
    expect(view.jenis.prefix).toBe("/ruu");
    expect(view.body).toStrictEqual({
      kind: "draft-text",
      slug: "perampasan-aset",
      id: "newer",
    });
  });

  it("keeps a bill's facts, stages and documents beside the text and the contents in the panel", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill,
      newest: drafted("newer"),
    });

    expect(view.panel.label).toBe("Daftar isi");
    expect(view.panel.sections.map((section) => section.kind)).toStrictEqual([
      "toc",
    ]);
    expect(view.related.map((section) => section.kind)).toStrictEqual([
      "facts",
      "stages",
      "documents",
    ]);
    expect(view.status).toMatchObject({
      state: "ruu",
      label: "Dibahas di DPR",
      notes: [
        { text: "Pembicaraan Tingkat II (Rapat Paripurna), 19 November 2026" },
      ],
    });
  });

  it("strips the documents oldest first: the newest is here, one with no text is not a link", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill,
      newest: drafted("newer"),
    });

    expect(
      view.versions?.versions.map((entry) => [
        entry.href,
        entry.missing,
        entry.here,
      ])
    ).toStrictEqual([
      ["/ruu/perampasan-aset/older/", false, false],
      [undefined, true, false],
      ["/ruu/perampasan-aset/newer/", false, true],
    ]);
    expect(
      view.versions?.versions.map((entry) => [entry.label, entry.date])
    ).toStrictEqual([
      ["Draf RUU", "2023-05"],
      ["Draf RUU", "2024-01"],
      ["Draf RUU", "2026-11-19"],
    ]);
    expect(view.versions?.compare).toStrictEqual({
      href: "/ruu/perampasan-aset/bandingkan/?v=older,newer",
      label: COMPARE_LABEL,
    });
  });

  it("lists stages and documents in the body when no document has text", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill: {
        ...bill,
        documents: bill.documents.map((entry) => ({
          ...entry,
          hasText: false,
        })),
      },
    });

    expect(view.body.kind).toBe("draft-index");
    expect(view.panel.sections).toStrictEqual([]);
    expect(view.related.map((section) => section.kind)).toStrictEqual([
      "facts",
    ]);
    expect(view.text).toBeUndefined();
    expect(view.versions?.compare).toBeUndefined();
  });

  it("shows the comparison at its own address, with the two documents chosen on the strip", () => {
    const view = billView("perampasan-aset", {
      at: "comparison",
      bill,
      comparison,
      loading: true,
    });

    expect(view.body).toMatchObject({ kind: "draft-compare", loading: true });
    expect(view.comparing).toBeTruthy();
    expect(view.crumbs.at(-1)).toStrictEqual({ label: "Bandingkan" });
    expect(view.panel.label).toBe("Yang berubah");
    expect(view.versions?.versions.some((entry) => entry.here)).toBeFalsy();
  });

  it("shows the shell of a comparison while the browser fetches it", () => {
    const view = billView("perampasan-aset", {
      at: "comparison",
      bill,
      loading: false,
    });

    expect(view.body.kind).toBe("compare-pending");
    expect(view.comparing).toBeTruthy();
    expect(view.versions?.chosen).toBeUndefined();
  });

  it("shows one document at its own address, with where it came from", () => {
    const view = billView("perampasan-aset", {
      at: "document",
      shown: drafted("newer"),
    });

    expect(view.crumbs).toStrictEqual([
      { href: "/peraturan/?jenis=ruu", label: "RUU" },
      { href: "/ruu/perampasan-aset/", label: "RUU Perampasan Aset" },
      { label: "Draf RUU (19 November 2026)" },
    ]);
    expect(view.eyebrow).toBe("RUU Perampasan Aset");
    expect(view.title).toBe("Draf RUU, 19 November 2026");
  });

  it("shows one document with where it came from and what to compare it with", () => {
    const view = billView("perampasan-aset", {
      at: "document",
      shown: drafted("newer"),
    });

    expect(view.status).toStrictEqual({
      kind: "provenance",
      provenance: "official",
    });
    expect(view.versions).toBeUndefined();
    expect(view.body).toStrictEqual({
      kind: "draft-text",
      slug: "perampasan-aset",
      id: "newer",
    });

    expect(view.related[0]).toMatchObject({
      kind: "facts",
      title: "Dokumen",
      links: [
        {
          href: "/ruu/perampasan-aset/bandingkan/?v=older,newer",
          label: "Bandingkan dengan Draf RUU (Mei 2023)",
        },
      ],
    });
  });
});
