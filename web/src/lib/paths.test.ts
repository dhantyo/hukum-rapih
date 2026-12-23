import * as v from "valibot";
import { describe, expect, it } from "vitest";

import { selectColumns } from "./compare.ts";
import {
  draftCompareUrl,
  hasMergedVersion,
  isLawHref,
  jenisOf,
  lawAddress,
  lawCite,
  lawCompareUrl,
  showsText,
  lawUrl,
  queryOf,
} from "./paths.ts";
import {
  COMPARE_SEGMENT,
  draftDocumentId,
  lawRouteFilters,
} from "./schemas.ts";

const BASE = "/uu/11/2008/";

describe(queryOf, () => {
  it("reads each field of a query string, decoded, the last of a repeated one", () => {
    expect(
      queryOf("?q=uu+ite&tahun=2008&q=perkawinan%20campuran")
    ).toStrictEqual({
      q: "perkawinan campuran",
      tahun: "2008",
    });
  });

  it("reads none from an empty query string", () => {
    expect(queryOf("")).toStrictEqual({});
  });
});

describe(lawCite, () => {
  it.each([
    ["/uu/8/2012/", "UU 8/2012"],
    ["/perppu/1/2009/", "Perppu 1/2009"],
    ["/uu/8/2012/asli/", "UU 8/2012"],
    ["/uud/1945/", "UUD 1945"],
    ["/uud-perubahan/2/2000/", "Perubahan Kedua UUD 1945"],
    ["/koleksi/ite/", undefined],
  ])("reads %s as %s", (href, cite) => {
    expect(lawCite(href)).toBe(cite);
  });
});

describe(lawAddress, () => {
  it.each([
    ["/koleksi/ite/", BASE],
    ["/koleksi/ite/2016-11-25/", "/uu/11/2008/2016-11-25/"],
    [BASE, "/uu/11/2008/asli/"],
    ["/uu/19/2016/", "/uu/19/2016/"],
  ])("moves %s of a merged collection to %s", (href, address) => {
    expect(lawAddress(href, BASE, true)).toBe(address);
  });

  it("keeps the base law's own address when the collection has no merged text", () => {
    expect(lawAddress(BASE, BASE, false)).toBe(BASE);
  });
});

describe(hasMergedVersion, () => {
  it("finds a merged version among a family's links", () => {
    expect(
      hasMergedVersion([{ href: BASE }, { href: "/koleksi/ite/2016-11-25/" }])
    ).toBeTruthy();
  });

  it("finds none when every version is a law's own text", () => {
    expect(hasMergedVersion([{ href: BASE }, {}])).toBeFalsy();
  });
});

describe("a comparison's address", () => {
  it("is the document's address, then bandingkan/, then the two versions in the query", () => {
    expect(lawCompareUrl(BASE)).toBe("/uu/11/2008/bandingkan/");
    expect(lawCompareUrl(BASE, ["uu_11_2008", "uu_1_2024"])).toBe(
      "/uu/11/2008/bandingkan/?v=uu_11_2008,uu_1_2024"
    );
    expect(draftCompareUrl("x")).toBe("/ruu/x/bandingkan/");
  });

  it("opens the same two columns selectColumns reads back", () => {
    const [, query] = draftCompareUrl("x", ["doc_a", "doc_b"]).split("?v=");

    expect(
      selectColumns(["doc_a", "doc_b"], { v: query }).columns
    ).toStrictEqual([0, 1]);
  });

  it("takes no address that a version, a Lampiran or a bill's document has", () => {
    expect(COMPARE_SEGMENT).toBe("bandingkan");
    expect(lawRouteFilters.versi(COMPARE_SEGMENT)).toBeFalsy();
    expect(COMPARE_SEGMENT).not.toBe("lampiran");
    expect(COMPARE_SEGMENT.startsWith("ruu_")).toBeFalsy();
    expect(v.is(draftDocumentId, COMPARE_SEGMENT)).toBeTruthy();
  });
});

describe("a law's address by kind", () => {
  it("builds the address from its kind, number and year, and reads the kind back", () => {
    const path = lawUrl({ jenis: "uu", nomor: "11", tahun: "2008" });

    expect(path).toBe("/uu/11/2008/");
    expect(jenisOf(path)).toBe("uu");
  });

  it("does the same for a Perppu", () => {
    const path = lawUrl({ jenis: "perppu", nomor: "2", tahun: "2022" });

    expect(path).toBe("/perppu/2/2022/");
    expect(jenisOf(path)).toBe("perppu");
    expect(isLawHref(path)).toBeTruthy();
  });

  it("leaves the number out of the address of a law that has none", () => {
    const path = lawUrl({ jenis: "uud", tahun: "1945" });

    expect(path).toBe("/uud/1945/");
    expect(jenisOf(path)).toBe("uud");
  });

  it("takes an address of a kind of law for a law's, and nothing else", () => {
    expect(isLawHref("/uu/4/2009/asli/")).toBeTruthy();
    expect(isLawHref("/ruu/perampasan-aset/")).toBeFalsy();
    expect(isLawHref("/koleksi/ite/")).toBeFalsy();
  });
});

describe(showsText, () => {
  it.each([
    "/uu/10/2008/",
    "/uu/10/2008/asli",
    "/uu/10/2008/2009-05-29/",
    "/uu/10/2008/bandingkan/",
    "/uu/10/2008/lampiran/1/",
    "/ruu/perampasan-aset/2026/",
    "/ruu/perampasan-aset/bandingkan/",
  ])("%s shows text", (path) => {
    expect(showsText(path)).toBeTruthy();
  });

  it.each(["/", "/peraturan/", "/tentang/", "/ruu/perampasan-aset/"])(
    "%s shows none",
    (path) => {
      expect(showsText(path)).toBeFalsy();
    }
  );
});
