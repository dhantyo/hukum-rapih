import * as v from "valibot";
import { describe, expect, it } from "vitest";

import type {
  DraftListing,
  LawOverview,
  LawRow,
} from "../server/records/listings.ts";
import type { Catalog, LawCatalogEntry } from "./catalog-record.ts";
import {
  availableYears,
  buildCatalogItems,
  buildInitialItems,
  countByJenis,
  filterRegulations,
  groupByYear,
  paginateRegulations,
  regulationsUrl,
} from "./regulations.ts";
import type { RegulationItem } from "./regulations.ts";
import { regulationsSearch } from "./schemas.ts";

const entry = (overrides: Partial<LawCatalogEntry>) =>
  ({
    id: "uu_1_2020",
    s: null,
    c: "UU 1/2020",
    t: "Tentang Satu",
    n: "1",
    y: 2020,
    st: "berlaku",
    m: [],
    k: 0,
    u: "/uu/1/2020/",
    ...overrides,
  }) satisfies LawCatalogEntry;

const draft = (overrides: Partial<DraftListing>) =>
  ({
    slug: "perampasan-aset",
    name: "RUU Perampasan Aset",
    title: "Rancangan Undang-Undang tentang Perampasan Aset",
    versions: 2,
    last: { stage: "pembicaraan_tingkat_i", note: null, date: "2026-11-19" },
    changes: null,
    ...overrides,
  }) satisfies DraftListing;

const row = (overrides: Partial<LawRow>) =>
  ({
    u: "/uu/1/2020/",
    title: "Tentang Satu",
    short: null,
    cite: "UU 1/2020",
    status: { key: "berlaku", label: "Berlaku" },
    date: "2020-02-03",
    changed: 0,
    amends: [],
    hasText: true,
    ...overrides,
  }) satisfies LawRow;

const item = (overrides: Partial<RegulationItem>) =>
  ({
    u: "/uu/1/2020/",
    jenis: "uu",
    title: "Tentang Satu",
    short: null,
    cite: "UU 1/2020",
    year: 2020,
    number: "1",
    statusKey: "berlaku",
    statusLabel: "Berlaku",
    date: null,
    stageText: null,
    changed: 0,
    amends: [],
    hasText: true,
    ...overrides,
  }) satisfies RegulationItem;

const catalogOf = (laws: LawCatalogEntry[]) =>
  ({ laws, koleksi: [] }) satisfies Catalog;

const overviewOf = (recent: LawRow[]) =>
  ({ recent, latest: [] }) satisfies LawOverview;

describe("the /peraturan/ search params", () => {
  it("defaults every field when the query is empty", () => {
    expect(v.parse(regulationsSearch, {})).toStrictEqual({
      q: "",
      jenis: "",
      tahun: "",
      status: "",
      halaman: 1,
    });
  });

  it("keeps valid values", () => {
    expect(
      v.parse(regulationsSearch, {
        q: "  minerba ",
        jenis: "ruu",
        tahun: "2026",
        status: "tidak_berlaku",
        halaman: "2",
      })
    ).toStrictEqual({
      q: "minerba",
      jenis: "ruu",
      tahun: "2026",
      status: "tidak_berlaku",
      halaman: 2,
    });
  });

  it("falls back to the defaults for invalid values", () => {
    expect(
      v.parse(regulationsSearch, {
        jenis: "keppres",
        tahun: "26",
        status: "invalid",
        halaman: "abc",
      })
    ).toStrictEqual({ q: "", jenis: "", tahun: "", status: "", halaman: 1 });
  });

  it("has no diubah status to filter by", () => {
    expect(v.parse(regulationsSearch, { status: "diubah" }).status).toBe("");
  });

  it("limits the search text to 200 characters", () => {
    expect(v.parse(regulationsSearch, { q: "a".repeat(300) }).q).toHaveLength(
      200
    );
  });

  it.each(["0", "-1", "-2", "1.5", "abc", ""])(
    "falls back to page 1 for halaman=%j",
    (halaman) => {
      expect(v.parse(regulationsSearch, { halaman }).halaman).toBe(1);
    }
  );
});

describe(buildCatalogItems, () => {
  it("keeps the catalog laws of every jenis with pages and takes bills from the drafts", () => {
    const items = buildCatalogItems(
      catalogOf([
        entry({}),
        entry({
          id: "perppu_1_2022",
          c: "Perppu 1/2022",
          u: "/perppu/1/2022/",
          y: 2022,
        }),
        entry({
          id: "keppres_1_2022",
          c: "Keppres 1/2022",
          u: "/keppres/1/2022/",
          y: 2022,
        }),
        entry({ id: "ruu_x", c: "RUU", st: "ruu", u: "/ruu/x/", y: 0 }),
      ]),
      [draft({})]
    );

    expect(items.map((found) => [found.u, found.jenis])).toStrictEqual([
      ["/ruu/perampasan-aset/", "ruu"],
      ["/perppu/1/2022/", "perppu"],
      ["/uu/1/2020/", "uu"],
    ]);
  });

  it("maps a draft to a bill item", () => {
    const [bill] = buildCatalogItems(catalogOf([]), [draft({})]);

    expect(bill).toStrictEqual(
      item({
        u: "/ruu/perampasan-aset/",
        jenis: "ruu",
        title: "RUU Perampasan Aset",
        cite: "RUU",
        year: 2026,
        number: "",
        statusKey: "ruu",
        statusLabel: "Sedang dibahas",
        date: "2026-11-19",
        stageText: "Pembicaraan Tingkat I",
        hasText: true,
      })
    );
  });

  it("shows the stage note over the stage label, and nothing without a stage", () => {
    const [noted, bare] = buildCatalogItems(catalogOf([]), [
      draft({
        slug: "a",
        last: {
          stage: "penyusunan",
          note: "Menunggu Surpres",
          date: "2026-01-02",
        },
      }),
      draft({ slug: "b", versions: 0, last: null }),
    ]);

    expect(noted?.stageText).toBe("Menunggu Surpres");
    expect(bare).toMatchObject({
      stageText: null,
      date: null,
      year: 0,
      hasText: false,
    });
  });

  it("names the laws a law amends by cite, keeping an unknown id as it is", () => {
    const items = buildCatalogItems(
      catalogOf([
        entry({ id: "uu_1_2020" }),
        entry({
          id: "uu_2_2021",
          c: "UU 2/2021",
          n: "2",
          y: 2021,
          m: ["uu_1_2020", "uu_9_1999"],
          u: "/uu/2/2021/",
        }),
      ]),
      []
    );

    expect(items[0]?.amends).toStrictEqual(["UU 1/2020", "uu_9_1999"]);
  });

  it("keeps source text as printed and falls back to the cite for a missing title", () => {
    const [titled, untitled] = buildCatalogItems(
      catalogOf([
        entry({ s: "UU Cipta Kerja", t: "TENTANG Djakarta jang" }),
        entry({
          id: "uu_2_2019",
          c: "UU 2/2019",
          n: "2",
          y: 2019,
          t: "",
          u: "/uu/2/2019/",
        }),
      ]),
      []
    );

    expect(titled).toMatchObject({
      title: "TENTANG Djakarta jang",
      short: "UU Cipta Kerja",
    });
    expect(untitled).toMatchObject({ title: "UU 2/2019", short: null });
  });

  it.each([
    ["berlaku", "Berlaku"],
    ["diubah", "Diubah"],
    ["dicabut", "Dicabut"],
    ["tidak_berlaku", "Tidak berlaku"],
  ])("labels status %s as %s", (st, label) => {
    const [found] = buildCatalogItems(catalogOf([entry({ st })]), []);

    expect(found).toMatchObject({ statusKey: st, statusLabel: label });
  });

  it("has no status for a law without one", () => {
    const [found] = buildCatalogItems(catalogOf([entry({ st: null })]), []);

    expect(found).toMatchObject({ statusKey: null, statusLabel: null });
  });

  it("takes date and hasText from the recent row, else null and true", () => {
    const items = buildCatalogItems(
      catalogOf([
        entry({}),
        entry({
          id: "uu_2_2021",
          c: "UU 2/2021",
          n: "2",
          y: 2021,
          u: "/uu/2/2021/",
        }),
      ]),
      [],
      [row({ date: "2020-02-03", hasText: false })]
    );

    expect(items.find((found) => found.u === "/uu/1/2020/")).toMatchObject({
      date: "2020-02-03",
      hasText: false,
    });
    expect(items.find((found) => found.u === "/uu/2/2021/")).toMatchObject({
      date: null,
      hasText: true,
    });
  });

  it("sorts by year desc, bills first in a year, higher number first, no year last", () => {
    const items = buildCatalogItems(
      catalogOf([
        entry({
          id: "uu_2_2026",
          c: "UU 2/2026",
          n: "2",
          y: 2026,
          u: "/uu/2/2026/",
        }),
        entry({
          id: "uu_27_2026",
          c: "UU 27/2026",
          n: "27",
          y: 2026,
          u: "/uu/27/2026/",
        }),
        entry({
          id: "uu_9_2025",
          c: "UU 9/2025",
          n: "9",
          y: 2025,
          u: "/uu/9/2025/",
        }),
        entry({ id: "uu_x_0", c: "UU X/0", n: "x", y: 0, u: "/uu/0/0/" }),
        entry({
          id: "uu_5_2026a",
          c: "UU 5A/2026",
          n: "5A",
          y: 2026,
          u: "/uu/5a/2026/",
        }),
      ]),
      [draft({ last: { stage: "penyusunan", note: null, date: "2026-03-01" } })]
    );

    expect(items.map((found) => found.cite)).toStrictEqual([
      "RUU",
      "UU 27/2026",
      "UU 5A/2026",
      "UU 2/2026",
      "UU 9/2025",
      "UU X/0",
    ]);
  });
});

describe(buildInitialItems, () => {
  it("maps recent law rows, reading number and year from the cite", () => {
    const [found] = buildInitialItems(
      overviewOf([
        row({
          u: "/uu/27/2026/",
          cite: "UU 27/2026",
          short: "UU Singkat",
          status: { key: "diubah", label: "Diubah" },
          changed: 3,
          amends: ["UU 1/2020"],
        }),
      ]),
      []
    );

    expect(found).toStrictEqual(
      item({
        u: "/uu/27/2026/",
        cite: "UU 27/2026",
        short: "UU Singkat",
        year: 2026,
        number: "27",
        statusKey: "diubah",
        statusLabel: "Diubah",
        date: "2020-02-03",
        changed: 3,
        amends: ["UU 1/2020"],
      })
    );
  });

  it("reads the year from the date when the cite has none, and has no status without one", () => {
    const [found] = buildInitialItems(
      overviewOf([
        row({ cite: "UU Darurat", date: "1951-05-01", status: null }),
      ]),
      []
    );

    expect(found).toMatchObject({
      year: 1951,
      number: "",
      statusKey: null,
      statusLabel: null,
    });
  });

  it("merges drafts and sorts newest first", () => {
    const items = buildInitialItems(
      overviewOf([
        row({ u: "/uu/1/2020/", cite: "UU 1/2020" }),
        row({ u: "/uu/3/2026/", cite: "UU 3/2026" }),
      ]),
      [
        draft({
          last: { stage: "penyusunan", note: null, date: "19 November 2026" },
        }),
      ]
    );

    expect(items.map((found) => found.u)).toStrictEqual([
      "/ruu/perampasan-aset/",
      "/uu/3/2026/",
      "/uu/1/2020/",
    ]);
  });
});

describe(filterRegulations, () => {
  const none = { jenis: "", tahun: "", status: "" } as const;

  const items = [
    item({ u: "/uu/1/2020/", statusKey: "berlaku", year: 2020 }),
    item({ u: "/uu/2/2021/", statusKey: "diubah", year: 2021 }),
    item({ u: "/uu/3/2022/", statusKey: "berlaku", year: 2022, changed: 2 }),
    item({ u: "/uu/4/2023/", statusKey: "tidak_berlaku", year: 2023 }),
    item({ u: "/uu/5/2024/", statusKey: "dicabut", year: 2024 }),
    item({
      u: "/perppu/6/2023/",
      jenis: "perppu",
      statusKey: "diubah",
      year: 2023,
    }),
    item({ u: "/ruu/x/", jenis: "ruu", statusKey: "ruu", year: 2026 }),
    item({ u: "/ruu/y/", jenis: "ruu", statusKey: null, year: 0 }),
  ];

  const paths = (filters: Parameters<typeof filterRegulations>[1]) =>
    filterRegulations(items, filters).map((found) => found.u);

  it("returns everything without filters", () => {
    expect(paths(none)).toHaveLength(items.length);
  });

  it("filters by jenis", () => {
    expect(paths({ ...none, jenis: "ruu" })).toStrictEqual([
      "/ruu/x/",
      "/ruu/y/",
    ]);
    expect(paths({ ...none, jenis: "uu" })).toHaveLength(5);
    expect(paths({ ...none, jenis: "perppu" })).toStrictEqual([
      "/perppu/6/2023/",
    ]);
  });

  it("filters by year and never matches an item without one", () => {
    expect(paths({ ...none, tahun: "2021" })).toStrictEqual(["/uu/2/2021/"]);
    expect(paths({ ...none, tahun: "0000" })).toStrictEqual([]);
  });

  it("filters berlaku by the status key only", () => {
    expect(paths({ ...none, status: "berlaku" })).toStrictEqual([
      "/uu/1/2020/",
      "/uu/3/2022/",
    ]);
  });

  it("filters tidak_berlaku to repealed and no-longer-in-force laws", () => {
    expect(paths({ ...none, status: "tidak_berlaku" })).toStrictEqual([
      "/uu/4/2023/",
      "/uu/5/2024/",
    ]);
  });

  it("filters ruu to bills and ruu-status items", () => {
    expect(paths({ ...none, status: "ruu" })).toStrictEqual([
      "/ruu/x/",
      "/ruu/y/",
    ]);
  });

  it("combines the filters", () => {
    expect(
      paths({ jenis: "uu", tahun: "2022", status: "berlaku" })
    ).toStrictEqual(["/uu/3/2022/"]);
    expect(paths({ jenis: "ruu", tahun: "2022", status: "" })).toStrictEqual(
      []
    );
  });
});

describe(availableYears, () => {
  it("lists each year once, newest first, without year 0", () => {
    expect(
      availableYears([
        item({ year: 2020 }),
        item({ year: 0 }),
        item({ year: 2026 }),
        item({ year: 2020 }),
      ])
    ).toStrictEqual([2026, 2020]);
  });
});

describe(paginateRegulations, () => {
  const many = Array.from({ length: 5 }, (_, index) =>
    item({ u: `/uu/${index}/2020/` })
  );

  it("slices a page and reports the 1-based range", () => {
    const page = paginateRegulations(many, 2, 2);

    expect(page.items.map((found) => found.u)).toStrictEqual([
      "/uu/2/2020/",
      "/uu/3/2020/",
    ]);
    expect(page).toMatchObject({
      page: 2,
      pageCount: 3,
      total: 5,
      start: 3,
      end: 4,
    });
  });

  it("ends the last page at the last item", () => {
    expect(paginateRegulations(many, 3, 2)).toMatchObject({
      page: 3,
      start: 5,
      end: 5,
    });
  });

  it.each([
    [0, 1],
    [-4, 1],
    [99, 3],
    [2.9, 2],
    [Number.NaN, 1],
  ])("clamps page %s to %s", (requested, expected) => {
    expect(paginateRegulations(many, requested, 2).page).toBe(expected);
  });

  it("returns one empty page for an empty list", () => {
    expect(paginateRegulations([], 7)).toStrictEqual({
      items: [],
      page: 1,
      pageCount: 1,
      total: 0,
      start: 0,
      end: 0,
    });
  });

  it("pages by 50 by default", () => {
    const fifty = Array.from({ length: 51 }, () => item({}));

    expect(paginateRegulations(fifty, 1)).toMatchObject({
      pageCount: 2,
      start: 1,
      end: 50,
    });
  });
});

describe(regulationsUrl, () => {
  it("is the bare path without filters or with defaults", () => {
    expect(regulationsUrl({})).toBe("/peraturan/");
    expect(
      regulationsUrl({ jenis: "", tahun: "", status: "", halaman: 1 })
    ).toBe("/peraturan/");
  });

  it("emits only the non-default params, in order", () => {
    expect(
      regulationsUrl({
        halaman: 3,
        status: "tidak_berlaku",
        tahun: "2026",
        jenis: "uu",
      })
    ).toBe("/peraturan/?jenis=uu&tahun=2026&status=tidak_berlaku&halaman=3");
    expect(regulationsUrl({ jenis: "ruu" })).toBe("/peraturan/?jenis=ruu");
  });

  it("carries the search text first, encoded", () => {
    expect(regulationsUrl({ q: "uu 11/2020", jenis: "uu" })).toBe(
      "/peraturan/?q=uu+11%2F2020&jenis=uu"
    );
    expect(regulationsUrl({ q: "" })).toBe("/peraturan/");
  });
});

describe(countByJenis, () => {
  it("counts each jenis under the other filters, ignoring the chosen jenis", () => {
    const items = [
      item({ jenis: "uu", year: 2020 }),
      item({ jenis: "uu", year: 2020, statusKey: "dicabut" }),
      item({ jenis: "uu", year: 2019 }),
      item({ jenis: "pp", year: 2020 }),
    ];

    const counts = countByJenis(items, {
      jenis: "pp",
      tahun: "2020",
      status: "berlaku",
    });

    expect(Object.fromEntries(counts)).toStrictEqual({ "": 2, uu: 1, pp: 1 });
  });
});

describe(groupByYear, () => {
  it("starts a group where the year changes and keeps the order", () => {
    const newest = item({ year: 2021, cite: "UU 2/2021" });
    const next = item({ year: 2021, cite: "UU 1/2021" });
    const undated = item({ year: 0 });

    expect(groupByYear([newest, next, undated])).toStrictEqual([
      { year: 2021, items: [newest, next] },
      { year: 0, items: [undated] },
    ]);
  });
});
