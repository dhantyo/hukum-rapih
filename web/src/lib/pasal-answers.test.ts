import { describe, expect, it } from "vitest";

import type { Pagefind } from "./pagefind.ts";
import { findPasal } from "./pasal-answers.ts";

interface Pasal {
  url: string;
  title: string;
  content: string;
  incomplete?: boolean;
}

const MARRIAGE_AGE: Pasal = {
  url: "/uu/1/1974/#pasal-7",
  title: "Perkawinan",
  content: "Pasal 7. Perkawinan hanya diizinkan pada umur 19 tahun.",
};

const indexOf = (records: Pasal[]) =>
  ({
    init: async () => {
      await Promise.resolve();
    },
    options: async () => {
      await Promise.resolve();
    },
    filters: async () => await Promise.resolve({ jenis: { uu: 1000 } }),
    search: async (query: string) => {
      const words = query.replaceAll('"', "").toLowerCase();

      return await Promise.resolve({
        results: records.flatMap(({ url, title, content, incomplete }) =>
          content.toLowerCase().includes(words)
            ? [
                {
                  id: url,
                  score: 1,
                  data: async () =>
                    await Promise.resolve({
                      url,
                      excerpt: "",
                      raw_content: content,
                      filters:
                        incomplete === true ? { belum_lengkap: ["ya"] } : {},
                      meta: { title, label: content.split(".")[0] },
                    }),
                },
              ]
            : []
        ),
      });
    },
  }) satisfies Pagefind;

describe(findPasal, () => {
  it("quotes the pasal with its source", async () => {
    await expect(
      findPasal(indexOf([MARRIAGE_AGE]), "Berapa umur untuk menikah?")
    ).resolves.toStrictEqual([
      {
        url: "/uu/1/1974/#pasal-7",
        cite: "UU 1/1974",
        label: "Pasal 7",
        title: "Perkawinan",
        quote: {
          parts: ["Perkawinan hanya diizinkan pada umur 19 tahun."],
          shortened: false,
        },
        caution: undefined,
      },
    ]);
  });

  it("puts the law before a regulation that says the same", async () => {
    const regulation = { ...MARRIAGE_AGE, url: "/pp/9/1975/#pasal-7" };

    const found = await findPasal(
      indexOf([regulation, MARRIAGE_AGE]),
      "umur menikah"
    );

    expect(found.map(({ cite }) => cite)).toStrictEqual([
      "UU 1/1974",
      "PP 9/1975",
    ]);
  });

  it("warns when the text may be out of date", async () => {
    const found = await findPasal(
      indexOf([
        { ...MARRIAGE_AGE, incomplete: true },
        { ...MARRIAGE_AGE, url: "/pp/9/1975/#pasal-7" },
      ]),
      "umur menikah"
    );

    expect(found.map(({ caution }) => caution)).toStrictEqual([
      "incomplete",
      "untracked",
    ]);
  });

  it("finds nothing when most of the question is not in the pasal", async () => {
    await expect(
      findPasal(indexOf([MARRIAGE_AGE]), "umur kucing persia peliharaan")
    ).resolves.toStrictEqual([]);
  });

  it("does not take a word that only begins like the one asked", async () => {
    const broker = {
      url: "/uu/40/2014/#pasal-30",
      title: "Perasuransian",
      content: "Pasal 30. Perusahaan pialang asuransi.",
    };

    await expect(findPasal(indexOf([broker]), "piala")).resolves.toStrictEqual(
      []
    );
  });

  it("finds nothing for a question without a telling word", async () => {
    await expect(
      findPasal(indexOf([MARRIAGE_AGE]), "apa itu?")
    ).resolves.toStrictEqual([]);
  });
});
