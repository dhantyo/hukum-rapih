import { describe, expect, it } from "vitest";

import type { AknNode } from "../server/records/reader-text.ts";
import {
  cukupJelas,
  hasPrintedOpening,
  openingSummary,
  pasalKey,
  preview,
} from "./display.ts";
import { tanggal, tanggalSingkat } from "./labels.ts";
import { citeOf, norm, parseCite, pasalOf } from "./search-query.ts";

describe(pasalKey, () => {
  it("lowers the case and drops everything but letters and digits", () => {
    expect(pasalKey("45A")).toBe("45a");
    expect(pasalKey("27 (ayat)")).toBe("27ayat");
  });
});

const paragraph = (text: string) => ({
  tag: "p",
  text,
  children: [],
});

describe(preview, () => {
  it("joins the paragraphs and cuts a long text at a word", () => {
    const article = {
      tag: "article",
      children: [paragraph("Setiap  orang"), paragraph("berhak atas sandang.")],
    };

    expect(preview(article)).toBe("Setiap orang berhak atas sandang.");
    expect(preview(article, 20)).toBe("Setiap orang berhak…");
  });
});

const part = (heading: string, children: AknNode[]) => ({
  tag: "recitals",
  heading,
  children,
});

describe(openingSummary, () => {
  it("names each opening clause by its head, with the number of points in its list", () => {
    const list = (count: number) => ({
      tag: "blockList",
      children: Array.from({ length: count }, () => paragraph("item")),
    });

    expect(
      openingSummary([
        paragraph("PRESIDEN REPUBLIK INDONESIA,"),
        part("Menimbang", [list(3)]),
        part("Mengingat", [paragraph("Pasal 5")]),
        part("Dengan Persetujuan Bersama", [paragraph("DPR")]),
        part("MEMUTUSKAN", []),
      ])
    ).toStrictEqual(["Menimbang (3)", "Mengingat"]);
  });
});

describe(cukupJelas, () => {
  it("is true only when every paragraph says so", () => {
    expect(
      cukupJelas({
        tag: "article",
        children: [paragraph("Cukup jelas."), paragraph("cukup  jelas")],
      })
    ).toBeTruthy();

    expect(
      cukupJelas({
        tag: "article",
        children: [paragraph("Cukup jelas."), paragraph("Ayat (1) dihapus.")],
      })
    ).toBeFalsy();

    expect(cukupJelas({ tag: "article", children: [] })).toBeFalsy();
  });
});

describe(tanggal, () => {
  it.each([
    ["2026-11-19", "19 November 2026"],
    ["2023-05", "Mei 2023"],
    ["2008", "2008"],
  ])("writes %s as %s", (date, written) => {
    expect(tanggal(date)).toBe(written);
  });
});

describe(tanggalSingkat, () => {
  it.each([
    ["2008-03-31", "31 Mar 2008"],
    ["2009-02-26", "26 Feb 2009"],
    ["2009-05-29", "29 Mei 2009"],
    ["2012-08-07", "7 Agu 2012"],
    ["2023-05", "Mei 2023"],
    ["2008", "2008"],
  ])("writes %s as %s", (date, written) => {
    expect(tanggalSingkat(date)).toBe(written);
  });
});

describe("search query", () => {
  it("drops case, accents and punctuation but keeps the slash", () => {
    expect(norm("  UU  No. 4/2009 ")).toBe("uu no 4/2009");
  });

  it.each([
    ["uu 4/2009", "4/2009"],
    ["uu no 4 tahun 2009", "4/2009"],
    ["4 2009", "4/2009"],
    ["perppu 2/2022", "2/2022"],
    ["ite", undefined],
  ])("reads the citation of %s", (query, citation) => {
    expect(citeOf(query)).toBe(citation);
  });

  it.each([
    ["uu 4/2009", "uu"],
    ["undang undang 4/2009", "uu"],
    ["perppu no 2 tahun 2022", "perppu"],
    ["Peraturan Pemerintah Pengganti Undang-Undang 2/2022", "perppu"],
    ["4/2009", undefined],
  ])("reads the jenis a citation names in %s", (query, jenis) => {
    expect(parseCite(query)?.jenis).toBe(jenis);
  });

  it.each([
    ["pasal 27 ite", { num: "27", rest: "ite" }],
    ["ite pasal 27", { num: "27", rest: "ite" }],
    ["pasal 5 uu 4/2009", { num: "5", rest: "uu 4/2009" }],
    ["ite", undefined],
  ])("reads the pasal of %s", (query, found) => {
    expect(pasalOf(query)).toStrictEqual(found);
  });
});

describe(hasPrintedOpening, () => {
  it("tells the UUD's Pembukaan from a law's list of grounds", () => {
    expect(
      hasPrintedOpening([
        paragraph("PEMBUKAAN"),
        paragraph(
          "Bahwa sesungguhnya kemerdekaan itu ialah hak segala bangsa."
        ),
      ])
    ).toBeTruthy();
    expect(
      hasPrintedOpening([paragraph("DENGAN RAHMAT TUHAN YANG MAHA ESA")])
    ).toBeFalsy();
  });
});
