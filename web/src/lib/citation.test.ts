import { describe, expect, it } from "vitest";

import { draftCitation, lawCitation, pasalCitation } from "./citation.ts";
import type { VersionStripView } from "./document-view.ts";

const point = (label: string, href: string, here: boolean) => ({
  label,
  href,
  here,
  date: null,
  missing: false,
});

const stripAt = (here: "original" | "older" | "newest") =>
  ({
    base: "/uu/11/2008/",
    merged: true,
    versions: [
      point("Teks asli", "/uu/11/2008/", here === "original"),
      point("Setelah UU 19/2016", "/koleksi/ite/2016-11-25/", here === "older"),
      point("Setelah UU 1/2024", "/koleksi/ite/", here === "newest"),
    ],
  }) satisfies VersionStripView;

describe(lawCitation, () => {
  it("cites a law that has no other version by its name and address", () => {
    expect(lawCitation("UU 8/2012", "/uu/8/2012/", undefined)).toStrictEqual({
      name: "UU 8/2012",
      href: "/uu/8/2012/",
    });
  });

  it.each([
    ["newest", "UU 11/2008", "/uu/11/2008/"],
    ["original", "UU 11/2008 (teks asli)", "/uu/11/2008/asli/"],
    [
      "older",
      "UU 11/2008 (teks setelah UU 19/2016)",
      "/uu/11/2008/2016-11-25/",
    ],
  ] as const)(
    "names the version when an amended law is read in its %s text",
    (here, name, href) => {
      expect(
        lawCitation("UU 11/2008", "/uu/11/2008/", stripAt(here))
      ).toStrictEqual({ name, href });
    }
  );

  it("cites an amending law as itself, not as a version of the law it changed", () => {
    expect(
      lawCitation("UU 19/2016", "/uu/19/2016/", stripAt("older"))
    ).toStrictEqual({ name: "UU 19/2016", href: "/uu/19/2016/" });
  });
});

describe(draftCitation, () => {
  it("names the document and links to it, not to the bill", () => {
    expect(
      draftCitation("RUU Contoh", "Draf RUU (3 Mei 2023)", "contoh", "draf-1")
    ).toStrictEqual({
      name: "RUU Contoh, Draf RUU (3 Mei 2023)",
      href: "/ruu/contoh/draf-1/",
    });
  });
});

describe(pasalCitation, () => {
  it("keeps the pasal's number as printed and links to its anchor", () => {
    expect(
      pasalCitation(
        { num: "45A", anchor: "pasal-45a" },
        { name: "UU 11/2008", href: "/uu/11/2008/" },
        "https://example.org"
      )
    ).toStrictEqual({
      title: "Pasal 45A UU 11/2008",
      link: "https://example.org/uu/11/2008/#pasal-45a",
    });
  });
});
