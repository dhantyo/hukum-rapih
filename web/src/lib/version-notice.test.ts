import { describe, expect, it } from "vitest";

import type { VersionStripView } from "./document-view.ts";
import { stripNotice } from "./version-notice.ts";

const point = (label: string, date: string, href: string, here: boolean) => ({
  id: label,
  label,
  date,
  href,
  here,
  missing: false,
});

const strip = (here: "original" | "newest") =>
  ({
    base: "/uu/13/2003/",
    merged: true,
    versions: [
      point("Asli", "2003-03-25", "/uu/13/2003/asli/", here === "original"),
      point("UU 6/2023", "2022-12-30", "/uu/13/2003/", here === "newest"),
    ],
  }) satisfies VersionStripView;

describe(stripNotice, () => {
  it("calls the newest text of a law in force the current one", () => {
    expect(stripNotice(strip("newest"), false, false)?.text).toContain(
      "Teks terbaru"
    );
  });

  it("never calls the text of a repealed law the current one (2026-12-26: UU 13/2003)", () => {
    expect(stripNotice(strip("newest"), false, true)?.text).toContain(
      "Teks terakhir"
    );

    expect(
      stripNotice(strip("original"), false, true)?.links.map(
        ({ label }) => label
      )
    ).toStrictEqual(["Lihat versi terakhir"]);
  });
});
