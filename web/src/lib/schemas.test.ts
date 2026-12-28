import * as v from "valibot";
import { describe, expect, it } from "vitest";

import {
  comparisonFilePath,
  lawPath,
  lawRouteFilters,
  NUMBERLESS_JENIS,
  picturePath,
  regulationJenis,
  SITE_JENIS,
  staticPagePath,
} from "./schemas.ts";

const RELEASE = "c501581381b8c443";

describe("the published comparison file path", () => {
  it.each([
    `/data/${RELEASE}/collections/ite/comparisons/index.json`,
    `/data/${RELEASE}/collections/ite/comparisons/uu_11_2008...uu_1_2024.json`,
    `/data/${RELEASE}/drafts/perampasan-aset/comparisons/ruu_x_2023-05_draft...ruu_x_2026-11-19_draft-final.json`,
  ])("accepts %s", (path) => {
    expect(v.is(comparisonFilePath, path)).toBeTruthy();
  });

  it.each([
    `/data/${RELEASE}/collections/ite/comparisons/../../active-release`,
    `/data/${RELEASE}/collections/ite/comparisons/..%2findex.json`,
    `/data/${RELEASE}/collections/../comparisons/index.json`,
    `/data/${RELEASE}/collections/ite/comparisons/a...b/c.json`,
    `/data/${RELEASE}/collections/ite/comparisons/a..b.json`,
    `/data/${RELEASE}/collections/ite/comparisons/index.json/`,
    `/data/.${RELEASE}/collections/ite/comparisons/index.json`,
    `/data/UPPER/collections/ite/comparisons/index.json`,
    `/data/${RELEASE}/collections/ITE/comparisons/index.json`,
    `/data/${RELEASE}/drafts/perampasan-aset/comparisons/index.json`,
    `/data/${RELEASE}/drafts/perampasan-aset/documents/ruu_x_2023-05_draft.json`,
    `/data/${RELEASE}/drafts/../comparisons/a...b.json`,
    `/data/${RELEASE}/ruu/perampasan-aset/comparisons/a...b.json`,
  ])("rejects %s", (path) => {
    expect(v.is(comparisonFilePath, path)).toBeFalsy();
  });
});

describe("the path of a kept Lampiran picture", () => {
  it.each([
    "/gambar/uu/2013/uu_12_2013-29.webp",
    "/gambar/uu/2017/uu_1_2017_2-4.webp",
  ])("accepts %s", (path) => {
    expect(v.is(picturePath, path)).toBeTruthy();
  });

  it.each([
    "/gambar/uu/2013/../../active-release",
    "/gambar/uu/2013/uu_12_2013-29.webp/",
    "/gambar/uu/2013/uu_12_2013-0.webp",
    "/gambar/keppres/2013/keppres_12_2013-29.webp",
    "/gambar/uu/2013/uu_12_2013-29.png",
  ])("rejects %s", (path) => {
    expect(v.is(picturePath, path)).toBeFalsy();
  });
});

describe("the path of a page built ahead of time", () => {
  it("accepts every page the build writes", () => {
    for (const path of [
      "/",
      "/tentang/",
      "/peraturan/",
      "/uu/11/2008/",
      "/uu/19/2003/asli/",
      "/uu/19/2003/2025-02-24/",
      "/uu/60/2024/lampiran/1/",
      "/uu/60/2024/lampiran/1/2/",
      "/ruu/perampasan-aset/",
      "/topik/",
      "/topik/pertambangan-migas-mineral-dan-energi/",
      "/bantuan-hukum/",
      "/kantor-hukum/",
      "/bantuan-hukum/jawa-timur/",
      "/uu/11/2008/bandingkan/",
      "/perppu/2/2022/bandingkan/",
      "/ruu/perampasan-aset/bandingkan/",
    ]) {
      expect(v.is(staticPagePath, path)).toBeTruthy();
    }
  });

  it("refuses what the Worker answers", () => {
    for (const path of [
      "/cari/",
      "/uu/11/2008",
      "/koleksi/bumn/perubahan.json",
      "/koleksi/bumn/",
      "/topik/bumn",
      "/topik/Bumn/",
      "/uu/19/2003/terbaru/",
      "/uu/tahun/abc/",
      "/uu/11/2008/bandingkan",
      "/uu/11/2008/bandingkan/lampiran/1/",
      "/uu/11/2008/bandingkan/2016-11-25/",
      "/data/c501581381b8c443/law-catalog.json",
    ]) {
      expect(v.is(staticPagePath, path)).toBeFalsy();
    }
  });
});

describe("the kinds of law with pages", () => {
  it.each(SITE_JENIS)(
    "%s is a law's address, its version and its Lampiran",
    (jenis) => {
      const address = v.is(v.picklist(NUMBERLESS_JENIS), jenis)
        ? `/${jenis}/2008/`
        : `/${jenis}/11/2008/`;

      expect(v.is(lawPath, address)).toBeTruthy();
      expect(v.is(staticPagePath, `${address}asli/`)).toBeTruthy();
      expect(v.is(staticPagePath, `${address}lampiran/1/`)).toBeTruthy();
      expect(lawRouteFilters.jenis(jenis)).toBeTruthy();
      expect(
        v.is(picturePath, `/gambar/${jenis}/2013/${jenis}_12_2013-29.webp`)
      ).toBeTruthy();
    }
  );

  it("leaves the number out of the UUD's address alone", () => {
    expect(v.is(lawPath, "/uud/1/1945/")).toBeFalsy();
    expect(v.is(lawPath, "/uu/2009/")).toBeFalsy();
  });

  it("never reads a law's number as its year, so /uu/4/2009/ is not year 4", () => {
    expect(lawRouteFilters.tahun("4")).toBeFalsy();
    expect(lawRouteFilters.tahun("2009")).toBeTruthy();
    expect(lawRouteFilters.nomor("4")).toBeTruthy();
    expect(lawRouteFilters.nomor("asli")).toBeFalsy();
  });

  it.each(["xx", "ruu", "peraturan", "tentang", "koleksi"])(
    "/%s/ is no kind of law",
    (segment) => {
      expect(v.is(lawPath, `/${segment}/11/2008/`)).toBeFalsy();
      expect(lawRouteFilters.jenis(segment)).toBeFalsy();
      expect(
        v.is(staticPagePath, `/${segment}/11/2008/lampiran/1/`)
      ).toBeFalsy();
    }
  );

  it("is the jenis filter of /peraturan/ with the bills", () => {
    for (const jenis of ["", "ruu", ...SITE_JENIS]) {
      expect(v.is(regulationJenis, jenis)).toBeTruthy();
    }

    expect(v.is(regulationJenis, "xx")).toBeFalsy();
  });

  it("asks of the version segment a text's name or a date", () => {
    expect(lawRouteFilters.versi("asli")).toBeTruthy();
    expect(lawRouteFilters.versi("2020-06-10")).toBeTruthy();
    expect(lawRouteFilters.versi("lampiran")).toBeFalsy();
    expect(lawRouteFilters.versi("terbaru")).toBeFalsy();
  });
});
