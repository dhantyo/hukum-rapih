import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readCollectionVersion } from "../server/records/collection-version.ts";
import { readDraftText } from "../server/records/draft.ts";
import { readLaw } from "../server/records/law.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { readSpanText } from "./compare-span.ts";
import type { SpanTextReaders } from "./compare-span.ts";
import type { Comparison } from "./compare.ts";
import { outlineOf } from "./text-outline.ts";

const textWith = (num: string) =>
  ({
    preface: [],
    preamble: [],
    body: [
      {
        tag: "article",
        eId: `pasal-${num}`,
        num,
        children: [{ tag: "p", text: `Isi Pasal ${num}.`, children: [] }],
      },
    ],
    conclusions: [],
    penjelasan: [{ tag: "p", text: `Penjelasan Pasal ${num}.`, children: [] }],
    anchors: { [num]: `pasal-${num}` },
  }) satisfies ReaderText;

const listed = [
  { date: "2009-01-12", href: "/uu/4/2009/" },
  { date: "2020-06-10", href: "/koleksi/minerba/2020-06-10/" },
  { date: "2025-03-19", href: "/koleksi/minerba/" },
];

const versions = [
  { id: "uu_4_2009", label: "Asli", cite: "UU 4/2009", date: "2009-01-12" },
  {
    id: "uu_3_2020",
    label: "Perubahan 1",
    cite: "UU 3/2020",
    date: "2020-06-10",
  },
  {
    id: "uu_2_2025",
    label: "Perubahan 2",
    cite: "UU 2/2025",
    date: "2025-03-19",
  },
];

const comparisonFor = (chosen: string[]) =>
  ({
    versions,
    requested: chosen.length > 0,
    unknown: false,
    chosen,
    rows: [],
    gap: 0,
  }) satisfies Comparison;

const collectionRecord = (date: string, text: ReaderText) => ({
  date,
  title: "UU Minerba",
  baseTitle: "UU 4/2009",
  status: { key: "berlaku", label: "Berlaku" },
  amended: 2,
  base: { label: "UU 4/2009", href: "/uu/4/2009/" },
  amendments: [],
  facts: [],
  versions: listed.map((entry, index) => ({
    ...entry,
    label: `V${index + 1}`,
    missing: false,
    inForce: index === listed.length - 1,
  })),
  incomplete: false,
  missing: 0,
  unreadable: [],
  unapplied: [],
  notes: {
    "1": [{ kind: "diubah", label: "UU 3/2020", by: "UU 3/2020" }],
  },
  text,
});

const lawRecord = (text: ReaderText) => ({
  path: "/uu/4/2009/",
  title: "UU 4/2009",
  subject: "Pertambangan",
  cite: "UU 4/2009",
  year: 2009,
  status: "berlaku",
  date: "2009-01-12",
  place: null,
  official: null,
  initiator: null,
  amendmentCount: 0,
  source: "https://example.com/uu-4-2009",
  sourceName: "BPK",
  pdf: null,
  revokedBy: [],
  relations: [],
  notes: {},
  text,
});

const draftRecord = (text: ReaderText) => ({
  name: "RUU X",
  title: "RUU tentang X",
  document: {
    id: "ruu_x_2026-11-19_draft",
    type: "draft",
    date: "2026-11-19",
    provenance: "official",
    source_url: null,
    hasText: true,
  },
  comparable: [],
  text,
});

interface CorpusState {
  directory: string;
  previous: string | undefined;
}

const corpusState: CorpusState = {
  directory: "",
  previous: undefined,
};

const writeRecord = async (relative: string, serialized: string) => {
  const target = path.join(corpusState.directory, "releases", "r1", relative);

  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, serialized);
};

const readers: SpanTextReaders = {
  collectionText: async (slug, version) =>
    await readCollectionVersion(slug, version),
  lawText: async (lawPath) => {
    const law = await readLaw(lawPath);

    return law?.text ? { text: law.text } : null;
  },
};

describe(readSpanText, () => {
  beforeEach(async () => {
    corpusState.previous = process.env.HUKUM_CORPUS_DIR;
    corpusState.directory = await mkdtemp(path.join(tmpdir(), "span-text-"));
    process.env.HUKUM_CORPUS_DIR = corpusState.directory;
    await writeFile(path.join(corpusState.directory, "active-release"), "r1\n");

    await writeRecord(
      "collections/minerba/latest.json",
      JSON.stringify(collectionRecord("2025-03-19", textWith("76")))
    );
    await writeRecord(
      "collections/minerba/2020-06-10.json",
      JSON.stringify(collectionRecord("2020-06-10", textWith("10")))
    );
    await writeRecord(
      "laws/uu/4/2009/index.json",
      JSON.stringify(lawRecord(textWith("1")))
    );
    await writeRecord(
      "drafts/x/documents/ruu_x_2026-11-19_draft.json",
      JSON.stringify(draftRecord(textWith("5")))
    );
  });

  afterEach(async () => {
    if (corpusState.previous === undefined) {
      delete process.env.HUKUM_CORPUS_DIR;
    } else {
      process.env.HUKUM_CORPUS_DIR = corpusState.previous;
    }

    await rm(corpusState.directory, { recursive: true, force: true });
  });

  it("outlines collection and draft reader texts while keeping explanation flag", async () => {
    const merged = await readCollectionVersion("minerba", "latest");
    const draft = await readDraftText("x", "ruu_x_2026-11-19_draft");

    expect(merged && outlineOf(merged.text).body[0]?.children).toStrictEqual(
      []
    );
    expect(merged && outlineOf(merged.text).explanation).toBeTruthy();
    expect(draft && outlineOf(draft.text).body[0]?.children).toStrictEqual([]);
    expect(draft && outlineOf(draft.text).explanation).toBeTruthy();
  });

  it.each([
    {
      name: "the page's own collection text on demand when it is a column",
      chosen: ["uu_3_2020", "uu_2_2025"],
      expected: "76",
    },
    {
      name: "another collection version when the page's version is not compared",
      chosen: ["uu_4_2009", "uu_3_2020"],
      expected: "10",
    },
    {
      name: "the base law text when only the base law is chosen",
      chosen: ["uu_4_2009"],
      expected: "1",
    },
  ])("reads $name", async ({ chosen, expected }) => {
    const actual = await readSpanText(
      {
        slug: "minerba",
        comparison: comparisonFor(chosen),
        pageDate: "2025-03-19",
        pageVersion: "latest",
        listed,
      },
      readers
    );

    expect(actual).toStrictEqual(textWith(expected));
  });

  it("skips reads when there is no comparison", async () => {
    const actual = await readSpanText(
      {
        slug: "minerba",
        comparison: null,
        pageDate: "2025-03-19",
        pageVersion: "latest",
        listed,
      },
      readers
    );

    expect(actual).toBeUndefined();
  });
});
