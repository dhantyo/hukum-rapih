import { describe, expect, it } from "vitest";

import type { SearchMatches } from "../lib/search-matches.ts";
import { plainResultsHtml } from "./plain-search-html.ts";

const law = {
  url: "/uu/11/2008/",
  name: "UU ITE",
  cite: "UU 11/2008",
  title: "Informasi & Transaksi Elektronik",
  status: { key: "diubah", label: "Diubah" },
  changed: 2,
};

const found = {
  articles: [{ label: "Pasal 27 UU ITE", url: "/uu/11/2008/#pasal-27", law }],
  collections: [
    {
      url: "/koleksi/ite/",
      name: "UU ITE",
      subject: null,
      count: 2,
      changed: 0,
      members: [
        { role: "pokok", cite: "UU 11/2008", title: null, url: "/uu/11/2008/" },
        { role: "digantikan", cite: "uu_gone", title: null, url: null },
      ],
    },
  ],
  laws: [law],
} satisfies SearchMatches;

const none = {
  articles: [],
  collections: [],
  laws: [],
} satisfies SearchMatches;

describe(plainResultsHtml, () => {
  it("lists a group only when it has something to show", () => {
    const html = plainResultsHtml("ite", found);

    expect(html).toContain(">Pasal</h2>");
    expect(html).toContain(">Koleksi</h2>");
    expect(html).toContain(">Nomor dan judul</h2>");
    expect(plainResultsHtml("ite", { ...none, laws: [law] })).not.toContain(
      ">Pasal</h2>"
    );
  });

  it("links a law to its page and a missing member to nothing", () => {
    const html = plainResultsHtml("ite", found);

    expect(html).toContain('href="/uu/11/2008/#pasal-27">Pasal 27 UU ITE</a>');
    expect(html).toContain('href="/uu/11/2008/">UU 11/2008</a>');
    expect(html).toContain(" uu_gone</li>");
  });

  it("writes the status and the number of changes as pills", () => {
    const html = plainResultsHtml("ite", { ...none, laws: [law] });

    expect(html).toContain(">Diubah</span>");
    expect(html).toContain(">diubah 2×</span>");
  });

  it("escapes what the catalog and the query hold", () => {
    expect(plainResultsHtml("ite", { ...none, laws: [law] })).toContain(
      "Informasi &amp; Transaksi Elektronik"
    );

    const html = plainResultsHtml("<b>&", none);

    expect(html).toContain("Tidak ada hasil untuk &quot;&lt;b&gt;&amp;&quot;.");
    expect(html).not.toContain("<b>");
  });

  it("says that full text needs JavaScript", () => {
    expect(plainResultsHtml("ite", found)).toContain(
      "Pencarian isi peraturan membutuhkan JavaScript."
    );
  });
});
