import { describe, expect, it } from "vitest";

import { selectColumns } from "./compare.ts";
import {
  draftCompareUrl,
  hasMergedVersion,
  isLawHref,
  jenisOf,
  lawAddress,
  lawUrl,
} from "./paths.ts";

const BASE = "/uu/11/2008/";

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

describe(draftCompareUrl, () => {
  it("opens the same two columns selectColumns reads back", () => {
    const [, query] = draftCompareUrl("x", ["doc_a", "doc_b"]).split("?v=");

    expect(
      selectColumns(["doc_a", "doc_b"], { v: query }).columns
    ).toStrictEqual([0, 1]);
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

  it("takes an address of a kind of law for a law's, and nothing else", () => {
    expect(isLawHref("/uu/4/2009/asli/")).toBeTruthy();
    expect(isLawHref("/ruu/perampasan-aset/")).toBeFalsy();
    expect(isLawHref("/koleksi/ite/")).toBeFalsy();
  });
});
