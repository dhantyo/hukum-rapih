import { describe, expect, it } from "vitest";

import { groupByLetter, matchTopics } from "./topic-index.ts";

const topics = [
  "AGRARIA, PERTANAHAN, TATA RUANG",
  "APBN",
  "KERJA SAMA PEMERINTAH DENGAN BADAN USAHA / KPBU",
  "KETENAGAKERJAAN",
  "PERPAJAKAN",
].map((name) => ({ name }));

const names = (found: readonly { name: string }[]) =>
  found.map(({ name }) => name);

describe(matchTopics, () => {
  it.each([
    ["a root inside a longer word", "tanah", [topics[0]]],
    ["the shortest name first", "kerja", [topics[3], topics[2]]],
    ["every word, in any order", "ruang agraria", [topics[0]]],
    ["no topic when one word is missing", "agraria pajak", []],
    ["the start of a word for three letters", "apb", [topics[1]]],
    ["nothing inside a word for three letters", "jak", []],
    ["nothing without a word", "?!", []],
  ])("finds %s", (_, query, found) => {
    expect(names(matchTopics(topics, query))).toStrictEqual(names(found));
  });
});

describe("a topic with aliases", () => {
  const everyday = [
    { name: "Kekerasan dalam rumah tangga", aliases: ["kdrt"] },
    { name: "Tanah dan sertipikat", aliases: ["sertifikat", "ppat"] },
  ];

  it.each([
    ["an alias alone", "kdrt", [everyday[0]]],
    ["an alias with a word of the name", "sertifikat tanah", [everyday[1]]],
    ["nothing for words of two topics", "kdrt tanah", []],
  ])("is found by %s", (_, query, found) => {
    expect(matchTopics(everyday, query)).toStrictEqual(found);
  });
});

describe(groupByLetter, () => {
  it("puts topics with the same first letter under one heading, in order", () => {
    expect(
      groupByLetter(topics).map(({ letter, topics: own }) => [
        letter,
        own.length,
      ])
    ).toStrictEqual([
      ["A", 2],
      ["K", 2],
      ["P", 1],
    ]);
  });
});
