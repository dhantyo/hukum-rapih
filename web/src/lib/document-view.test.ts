import { describe, expect, it } from "vitest";

import type { DraftBill } from "../server/records/draft.ts";
import { billView } from "./bill-view.ts";
import type { Collection, CollectionComparisonView } from "./collections.ts";
import type { PublishedComparison } from "./compare.ts";
import { namedIn, ofKind } from "./document-view.ts";
import type { DocumentView } from "./document-view.ts";
import type { OutlinedDraftText } from "./drafts.ts";
import { originOf } from "./law-facts.ts";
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

const factsOf = (view: DocumentView) =>
  view.related.flatMap((section) => ofKind(section, "facts")?.facts ?? []);

const factOf = (view: DocumentView, label: string) =>
  factsOf(view).find((fact) => fact.label === label);

const sourcesOf = (view: DocumentView) =>
  view.related.flatMap((section) => ofKind(section, "sources")?.links ?? []);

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

  it("lists the topics the law is in, as its record names them", () => {
    const topik = [
      {
        name: "PERS, POS, DAN PERIKLANAN",
        href: "/topik/pers-pos-dan-periklanan/",
      },
    ];

    expect(factOf(lawView({ ...law, topik }), "Topik")).toStrictEqual({
      label: "Topik",
      links: [{ label: topik[0].name, href: topik[0].href }],
    });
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
      notes: [{ text: "Ditetapkan 21 April 2008" }],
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

  it("lists the laws it revoked and the laws that revoked it, each a link", () => {
    const view = lawView({
      ...law,
      relations: [link("UU 5/2008", "mencabut"), link("UU 3/2003", "mencabut")],
      revokedBy: [
        { label: "UU 8/2031 tentang X", href: "/uu/8/2031/", date: null },
      ],
    });

    expect(factOf(view, "Mencabut")?.links).toStrictEqual([
      { label: "UU 5/2008", href: "/uu/5/2008/" },
      { label: "UU 3/2003", href: "/uu/3/2003/" },
    ]);
    expect(factOf(view, "Dicabut oleh")?.links).toStrictEqual([
      { label: "UU 8/2031", href: "/uu/8/2031/" },
    ]);
  });

  it("offers the official PDF first, then the official page, and leaves out a copy it does not have", () => {
    expect(sourcesOf(lawView({ ...law, archive: undefined }))).toStrictEqual([
      { label: "Unduh PDF resmi", href: law.pdf, leads: "download" },
      { label: `Buka di ${law.sourceName}`, href: law.source, leads: "visit" },
    ]);
  });

  it("keeps 'Naskah pokok' on an amending law's page and leaves out the 'Mengubah' line that names the same law", () => {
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

    expect(factOf(view, "Naskah pokok")?.links).toStrictEqual([
      { label: "UU 11/2008", href: "/uu/11/2008/" },
    ]);
    expect(factOf(view, "Mengubah")).toBeUndefined();
  });

  it("drops 'Naskah pokok' when it points at the page being read", () => {
    const view = lawView({
      ...law,
      family: {
        ...family,
        steps: [{ kind: "pokok", label: "UU 11/2008", href: "/uu/11/2008/" }],
      },
    });

    expect(factOf(view, "Naskah pokok")).toBeUndefined();
  });

  it("names the law that repealed it in the status alone, not as a note or under Hubungan", () => {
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
    expect(factOf(view, "Dicabut oleh")).toBeUndefined();
  });

  it("names the MK ruling that struck the whole law, and the one a revived law applies again by", () => {
    const ruling = {
      putusan: "001-021-022/PUU-I/2003",
      url: "https://peraturan.bpk.go.id/DownloadUjiMateri/126/Putusan.pdf",
      date: "2004-12-15",
      dateLabel: "15 Desember 2004",
    };

    const name = {
      label: "Putusan MK 001-021-022/PUU-I/2003 (15 Desember 2004)",
      href: ruling.url,
    };

    expect(
      lawView({
        ...law,
        status: "tidak_berlaku",
        statusLabel: "Tidak berlaku",
        struck: ruling,
      }).status
    ).toMatchObject({
      label: "Tidak berlaku",
      notes: [{ text: "dibatalkan oleh", names: [name] }],
    });
    expect(lawView({ ...law, revived: ruling }).status).toMatchObject({
      label: "Berlaku",
      notes: [
        { text: "Ditetapkan 21 April 2008" },
        { text: "berlaku kembali menurut", names: [name] },
      ],
    });
  });

  it("warns that the text lacks what an omnibus law changed, with a link to where it did", () => {
    const change = {
      label: "Perppu 2/2022",
      subject: "Cipta Kerja",
      pasal: "109",
      enactedBy: "UU 6/2023",
      href: "/perppu/2/2022/#pasal-109",
    };

    expect(lawView({ ...law, unread: [change] }).warnings).toMatchObject([
      {
        kind: "unread-changes",
        text: "Teks ini belum memuat perubahan oleh Perppu 2/2022 tentang Cipta Kerja (ditetapkan dengan UU 6/2023).",
        links: [{ href: change.href, label: "Lihat Pasal 109 Perppu 2/2022" }],
      },
    ]);
    expect(lawView(law).warnings).toStrictEqual([]);
    expect(
      lawView({ ...law, text: null, unread: [change] }).warnings
    ).toStrictEqual([]);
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

  it("puts the facts above the text and the text in the body", () => {
    const view = lawView({
      ...law,
      relations: [link("UU 5/2008", "mencabut")],
    });

    expect(factOf(view, "Mencabut")).toBeDefined();
    expect(view.body).toStrictEqual({
      kind: "law-text",
      path: "/uu/11/2008/",
      lampiran: { law: "/uu/11/2008/", names: ["Lampiran I"] },
      cite: { name: "UU 11/2008", href: "/uu/11/2008/" },
    });
    expect(view.comparing).toBeFalsy();
  });

  it("says why a law without text has none", () => {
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
    expect(factOf(view, "Mencabut")).toBeDefined();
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
  origin: originOf(law),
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

const notesOf = (dates: Partial<OutlinedLaw>) => {
  const status = ofKind(lawView({ ...law, ...dates }).status, "status");

  return status?.notes.map((note) => note.text);
};

describe("the date beside the status", () => {
  it.each([
    [
      "the promulgation before the enactment",
      { promulgated: "2008-04-28" },
      ["Diundangkan 28 April 2008"],
    ],
    [
      "the enactment of a law with no promulgation",
      {},
      ["Ditetapkan 21 April 2008"],
    ],
    [
      "the enactment when the promulgation is of another year than the law",
      { promulgated: "2108-04-28" },
      ["Ditetapkan 21 April 2008"],
    ],
    ["none when no date is of the law's year", { date: "2010-04-21" }, []],
    ["none for a law no longer in force", { status: "dicabut" }, []],
  ])("shows %s", (_name, dates, notes) => {
    expect(notesOf(dates)).toStrictEqual(notes);
  });

  it("keeps a promulgation it does not show among the facts", () => {
    const gone = { ...law, promulgated: "2008-04-28" };

    expect(factOf(lawView(gone), "Diundangkan")).toBeUndefined();
    expect(
      factOf(lawView({ ...gone, status: "dicabut" }), "Diundangkan")?.value
    ).toBe("28 April 2008");
  });
});

describe(mergedView, () => {
  it("names the official PDF of a merged text as the original's", () => {
    expect(sourcesOf(mergedView(collection, reading)).at(0)).toStrictEqual({
      label: "Unduh PDF resmi teks asli",
      href: law.pdf,
      leads: "download",
    });
  });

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

  it("puts a dated version of a law under the law's own address in the crumbs", () => {
    const view = mergedView(collection, { ...reading, dated: "2016-11-25" });

    expect(view.crumbs.slice(-2)).toStrictEqual([
      { href: "/uu/11/2008/", label: "UU 11/2008" },
      { label: "Versi 25 November 2016" },
    ]);
  });

  it("says only the state of a merged text, on a strip that knows where it is", () => {
    const view = mergedView(collection, reading);

    expect(view.status).toStrictEqual({
      kind: "status",
      state: "berlaku",
      label: "Berlaku",
      revokedBy: [],
      notes: [{ text: "Ditetapkan 21 April 2008" }],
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
    expect(factOf(view, "Dicabut oleh")?.links).toStrictEqual([
      { label: "UU 8/2012", href: "/uu/8/2012/" },
    ]);
  });

  it("lists no changes beside a text to read", () => {
    expect(mergedView(collection, reading).changes).toBeUndefined();
  });

  it("links an amending law on the strip's point that names it", () => {
    const view = mergedView(collection, reading);

    expect(view.versions?.versions.map((entry) => entry.by)).toStrictEqual([
      undefined,
      [{ href: "/uu/1/2024/", label: "UU 1/2024" }],
    ]);
  });

  it("says which laws the base law revoked, and nothing when there are none", () => {
    expect(factOf(mergedView(collection, reading), "Mencabut")).toBeUndefined();
    expect(
      factOf(
        mergedView(
          { ...collection, relations: [link("UU 4/1999", "mencabut")] },
          reading
        ),
        "Mencabut"
      )?.links
    ).toStrictEqual([{ label: "UU 4/1999", href: "/uu/4/1999/" }]);
  });

  it("puts the comparison against the original in the notice bar, not on the strip", () => {
    const { notice } = mergedView(collection, reading);

    expect(notice).toMatchObject({
      kind: "latest-version",
      links: [
        {
          href: "/uu/11/2008/bandingkan/?v=uu_11_2008,uu_1_2024",
          label: "Bandingkan dengan teks asli",
        },
      ],
    });
    expect(
      mergedView(collection, { at: "text", comparable: false }).notice?.links
    ).toStrictEqual([]);
    expect(mergedView(collection, reading).versions).not.toHaveProperty(
      "compare"
    );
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
    expect(view.notice?.links).toStrictEqual([]);
  });

  it("makes a comparison page: its crumb, the changes in the panel, both versions chosen on the strip", () => {
    const view = mergedView(collection, { at: "comparison", comparison });

    expect(view.crumbs.slice(-2)).toStrictEqual([
      { href: "/uu/11/2008/", label: "UU 11/2008" },
      { label: "Bandingkan" },
    ]);
    expect(view).toMatchObject({
      comparing: true,
      changes: { rows: comparison.rows },
      body: { kind: "merged-compare" },
    });
    expect(view.versions).toMatchObject({
      chosen: ["uu_11_2008", "uu_1_2024"],
    });
    expect(view.body).toMatchObject({
      options: [
        { value: "uu_11_2008", name: "UU 11/2008 · 21 April 2008" },
        { value: "uu_1_2024", name: "UU 1/2024 · 2 Januari 2024" },
      ],
    });
    expect(view.versions?.versions.some((entry) => entry.here)).toBeFalsy();
  });

  it("keeps its law's topics on the text and drops them from a comparison", () => {
    const topics = [{ name: "BUMN", href: "/topik/bumn/" }];

    expect(
      factOf(mergedView(collection, { ...reading, topics }), "Topik")?.links
    ).toStrictEqual([{ label: "BUMN", href: "/topik/bumn/" }]);
    expect(
      factOf(mergedView(collection, { at: "comparison" }), "Topik")?.links
    ).toStrictEqual([]);
  });

  it("makes the same page while the comparison is fetched: the layout and the panel are there, the body waits", () => {
    const view = mergedView(collection, { at: "comparison" });

    expect(view.comparing).toBeTruthy();
    expect(view.changes?.rows).toStrictEqual([]);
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

const merged = (path: string) =>
  ({
    ...collection,
    path,
    comparedIds: ["uu_11_2008", "uu_1_2024", "uu_3_2030"],
    merged: {
      ...collection.merged,
      versions: [
        collection.merged.versions[0],
        {
          label: "Setelah UU 1/2024",
          date: "2024-01-02",
          href: "/koleksi/ite/2024-01-02/",
          missing: false,
          inForce: false,
          ids: ["uu_11_2008", "uu_1_2024"],
        },
        {
          label: "Setelah UU 3/2030",
          date: "2030-05-06",
          href: "/koleksi/ite/",
          missing: false,
          inForce: true,
          ids: ["uu_11_2008", "uu_1_2024", "uu_3_2030"],
        },
      ],
    },
  }) satisfies Collection;

const explained = (of: Collection) =>
  ({
    ...of,
    merged: { ...of.merged, text: { ...outline, explanation: true } },
  }) satisfies Collection;

const amending = (ids: [string | undefined, string | undefined]) =>
  ({
    ...law,
    path: "/uu/1/2024/",
    family: {
      ...family,
      isBase: false,
      steps: [{ kind: "pokok", label: "UU 11/2008", href: "/uu/11/2008/" }],
      versions: [
        { ...family.versions[0], here: false, made: false, compareId: ids[0] },
        {
          kind: "point",
          label: "Setelah UU 1/2024",
          date: "2024-01-02",
          href: "/koleksi/ite/2024-01-02/",
          inForce: true,
          here: false,
          made: true,
          compareId: ids[1],
        },
      ],
    },
  }) satisfies OutlinedLaw;

const MERGED_NOTE =
  "Teks tiap versi disusun otomatis dari naskah perubahannya.";

describe("the notice bar", () => {
  it("tells an older merged text from the newest, and offers the newest and a comparison against it", () => {
    const view = mergedView(merged("/koleksi/ite/2024-01-02/"), reading);

    expect(view.notice).toStrictEqual({
      kind: "older-version",
      text: "Versi 2 Jan 2024 (setelah UU 1/2024)",
      links: [
        { href: "/uu/11/2008/", label: "Lihat versi terbaru" },
        {
          href: "/uu/11/2008/bandingkan/?v=uu_1_2024,uu_3_2030",
          label: "Bandingkan dengan versi terbaru",
        },
      ],
      note: MERGED_NOTE,
    });
  });

  it("leaves out the comparison of an older text where the page cannot compare", () => {
    const view = mergedView(merged("/koleksi/ite/2024-01-02/"), {
      at: "text",
      comparable: false,
    });

    expect(view.notice?.links.map((action) => action.label)).toStrictEqual([
      "Lihat versi terbaru",
    ]);
  });

  it("says which is the newest merged text, with the comparison against the original", () => {
    expect(mergedView(merged("/koleksi/ite/"), reading).notice).toStrictEqual({
      kind: "latest-version",
      text: "Teks terbaru",
      made: "setelah UU 3/2030 · 6 Mei 2030",
      links: [
        {
          href: "/uu/11/2008/bandingkan/?v=uu_11_2008,uu_3_2030",
          label: "Bandingkan dengan teks asli",
        },
      ],
      note: MERGED_NOTE,
    });
  });

  it("says nothing on a comparison", () => {
    expect(
      mergedView(merged("/koleksi/ite/2024-01-02/"), { at: "comparison" })
        .notice
    ).toBeUndefined();
  });

  it("says in the notice's note where the Penjelasan comes from, and not again above the text", () => {
    const view = mergedView(
      explained(merged("/koleksi/ite/2024-01-02/")),
      reading
    );

    expect(view.notice).toMatchObject({
      note: `${MERGED_NOTE} Penjelasan menurut teks asli UU 11/2008.`,
    });
    expect(view.body).toMatchObject({ kind: "merged-text", note: undefined });
  });

  it("says where the Penjelasan comes from above the text when no notice can hold it", () => {
    const view = mergedView(
      explained({
        ...collection,
        merged: {
          ...collection.merged,
          versions: [collection.merged.versions[1]],
        },
      }),
      reading
    );

    expect(view.notice).toBeUndefined();
    expect(view.body).toMatchObject({
      note: "Penjelasan menurut teks asli UU 11/2008.",
    });
  });

  it("says 'Teks asli' on the base law's own text where a merged text exists", () => {
    const view = lawView({
      ...law,
      family: {
        ...family,
        versions: [
          { ...family.versions[0], href: "/uu/11/2008/asli/", here: true },
          {
            kind: "point",
            label: "Setelah UU 1/2024",
            date: "2024-01-02",
            href: "/koleksi/ite/",
            inForce: true,
            here: false,
            made: false,
          },
        ],
      },
    });

    expect(view.notice).toStrictEqual({
      kind: "original-text",
      text: "Teks asli",
      links: [{ href: "/uu/11/2008/", label: "Lihat versi terbaru" }],
    });
    expect(view.crumbs.slice(-2)).toStrictEqual([
      { href: "/uu/11/2008/", label: "UU 11/2008" },
      { label: "Teks asli" },
    ]);
  });

  it("says nothing on a law with no merged text and on a law with no versions", () => {
    expect(lawView(law).notice).toBeUndefined();
    expect(lawView({ ...law, family: undefined }).notice).toBeUndefined();
  });

  describe("on an amending law's page", () => {
    it("links the text the law made and the comparison, the strip keeping no compare button of its own", () => {
      const view = lawView(amending(["uu_11_2008", "uu_1_2024"]));

      expect(view.notice).toStrictEqual({
        kind: "amending-law",
        text: "Perubahan atas UU 11/2008",
        links: [
          {
            href: "/uu/11/2008/2024-01-02/",
            label: "Teks UU 11/2008 setelah perubahan ini",
          },
          {
            href: "/uu/11/2008/bandingkan/?v=uu_11_2008,uu_1_2024",
            label: COMPARE_LABEL,
          },
        ],
      });
      expect(view.versions).not.toHaveProperty("compare");
    });

    it("keeps the text link and drops the comparison where the record names no pair", () => {
      expect(
        lawView(amending(["uu_11_2008", undefined])).notice?.links
      ).toStrictEqual([
        {
          href: "/uu/11/2008/2024-01-02/",
          label: "Teks UU 11/2008 setelah perubahan ini",
        },
      ]);
    });

    it("says nothing where the law made no version", () => {
      const view = lawView({
        ...amending(["uu_11_2008", "uu_1_2024"]),
        family: {
          ...amending(["a", "b"]).family,
          versions: family.versions.map((version) => ({
            ...version,
            made: false,
          })),
        },
      });

      expect(view.notice).toBeUndefined();
    });
  });
});

describe(billView, () => {
  it("shows the newest document's text at the bill's address, stages and documents beside it", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill,
      newest: drafted("newer"),
    });

    expect(view.crumbs).toStrictEqual([
      { href: "/peraturan/", label: "Peraturan" },
      { href: "/peraturan/?jenis=ruu", label: "Sedang dibahas" },
      { label: "RUU Perampasan Aset" },
    ]);
    expect(view.eyebrow).toBe("Rancangan Undang-Undang");
    expect(view.jenis.prefix).toBe("/ruu");
    expect(view.body).toStrictEqual({
      kind: "draft-text",
      slug: "perampasan-aset",
      id: "newer",
      cite: {
        name: "RUU Perampasan Aset, Draf RUU (19 November 2026)",
        href: "/ruu/perampasan-aset/newer/",
      },
    });
  });

  it("keeps a bill's facts, stages and documents above the text", () => {
    const view = billView("perampasan-aset", {
      at: "bill",
      bill,
      newest: drafted("newer"),
    });

    expect(view.related.map((section) => section.kind)).toStrictEqual([
      "facts",
      "sources",
      "journey",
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
    expect(view.related.map((section) => section.kind)).toStrictEqual([
      "facts",
      "sources",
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
    expect(view.changes).toMatchObject({ draft: true });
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
      { href: "/peraturan/", label: "Peraturan" },
      { href: "/peraturan/?jenis=ruu", label: "Sedang dibahas" },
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
      cite: {
        name: "RUU Perampasan Aset, Draf RUU (19 November 2026)",
        href: "/ruu/perampasan-aset/newer/",
      },
    });

    expect(factOf(view, "Bandingkan dengan")?.links).toStrictEqual([
      {
        href: "/ruu/perampasan-aset/bandingkan/?v=older,newer",
        label: "Draf RUU (Mei 2023)",
      },
    ]);
  });
});
