import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { byNumber } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import { numbersOf } from "./compared-pasal.ts";
import type { ComparedPasal } from "./compared-pasal.ts";
import { pasalKey } from "./display.ts";
import { isLawHref } from "./paths.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";

/** A pasal of the compared span that reads the same in every column. */
export interface UnchangedPasal {
  num: string;
  key: string;
  node: AknNode;
}

/** A BAB of the comparison: the element id its divider takes, its label as printed ("BAB I") and
 * its heading. */
export interface SpanChapter {
  id: string;
  title: string;
  heading?: string;
  /** None of its pasal changed: "Yang berubah saja" hides the BAB with them. */
  quiet?: boolean;
}

/** One stop in the comparison, in pasal order: a pasal that differs, a run of neighbouring pasal
 * that do not, or the BAB the pasal after it opens. */
export type SpanEntry =
  | { kind: "changed"; row: ComparedPasal }
  | { kind: "same"; pasal: UnchangedPasal[] }
  | ({ kind: "chapter" } & SpanChapter);

/** A law's BAB, each with the numbers of the pasal it holds, as the law's text outline gives them. */
export interface LawChapter extends SpanChapter {
  nums: readonly string[];
}

/** Where the text of the unchanged pasal comes from: the text the page already shows, another
 * version of the collection, or the first version's own law. */
export type TextSource =
  | { from: "page" }
  | { from: "collection"; version: string }
  | { from: "law"; path: string };

/** A version the page lists, as the collection record gives it. `ids` are the laws the row stands
 * for: the base law, or the amending laws a merged version applies. */
export interface ListedVersion {
  date: string | null;
  href?: string;
  ids: readonly string[];
}

const LATEST = "latest";
const RANGE_DASH = "–";

const articlesOf = (nodes: readonly AknNode[]) => {
  const found: AknNode[] = [];

  const visit = (list: readonly AknNode[]) => {
    for (const node of list) {
      if (node.tag === "article") {
        found.push(node);
      } else {
        visit(node.children);
      }
    }
  };

  visit(nodes);

  return found;
};

const unchangedIn = (text: ReaderText, rows: readonly ComparedPasal[]) => {
  const changed = new Set(rows.map((row) => row.num));
  const seen = new Set<string>();

  return articlesOf(text.body).flatMap((node) => {
    const { num } = node;

    if (!isPresent(num) || changed.has(num) || seen.has(num)) {
      return [];
    }

    seen.add(num);

    return [{ num, key: pasalKey(num), node } satisfies UnchangedPasal];
  });
};

/** The BAB of a law's text outline, in reading order. */
export const chaptersOfText = (outline: TextOutline) =>
  outline.body.flatMap((node) =>
    node.tag === "chapter" && isPresent(node.eId)
      ? [
          {
            id: node.eId,
            title: `BAB ${node.num ?? ""}`.trim(),
            heading: node.heading,
            nums: articlesOf([node]).flatMap((article) =>
              isPresent(article.num) ? [article.num] : []
            ),
          } satisfies LawChapter,
        ]
      : []
  );

const entryNum = (entry: SpanEntry) => {
  if (entry.kind === "chapter") {
    return "";
  }

  return entry.kind === "changed" ? entry.row.num : (entry.pasal[0]?.num ?? "");
};

const inPasalOrder = (entries: readonly SpanEntry[]) =>
  entries.toSorted((x, y) => byNumber(entryNum(x), entryNum(y)));

const withChapters = (
  entries: readonly SpanEntry[],
  chapters: readonly LawChapter[]
) => {
  const byNum = new Map(
    chapters.flatMap((chapter) => chapter.nums.map((num) => [num, chapter]))
  );

  const placed: SpanEntry[] = [];
  let current: LawChapter | undefined;

  for (const entry of entries) {
    const here = byNum.get(entryNum(entry)) ?? current ?? chapters[0];

    if (here !== current) {
      current = here;
      placed.push({
        kind: "chapter",
        id: here.id,
        title: here.title,
        heading: here.heading,
      });
    }

    placed.push(entry);
  }

  return placed;
};

const markQuiet = (entries: SpanEntry[]) => {
  let open: SpanEntry | undefined;

  for (const entry of entries) {
    if (entry.kind === "chapter") {
      entry.quiet = true;
      open = entry;
    } else if (entry.kind === "changed" && open?.kind === "chapter") {
      open.quiet = false;
    }
  }

  return entries;
};

const joinRuns = (entries: readonly SpanEntry[]) => {
  const joined: SpanEntry[] = [];

  for (const entry of entries) {
    const last = joined.at(-1);

    if (entry.kind === "same" && last?.kind === "same") {
      last.pasal.push(...entry.pasal);
    } else {
      joined.push(
        entry.kind === "same"
          ? { kind: "same", pasal: [...entry.pasal] }
          : entry
      );
    }
  }

  return joined;
};

/**
 * Every pasal of the compared span in order: the changed `rows` as they are, and the pasal of
 * `text` (the text of one of the compared versions) that no row names, gathered into runs of
 * neighbours. Without `text` only the rows remain. `chapters` are the law's BAB, each opening
 * before its first stop. The list is built once for the comparison: a filter by pasal hides stops
 * of it (`isNamed`), it never builds another.
 */
export const spanEntries = (
  rows: readonly ComparedPasal[],
  text: ReaderText | undefined,
  chapters: readonly LawChapter[] = []
) => {
  const changed = rows.map(
    (row) => ({ kind: "changed", row }) satisfies SpanEntry
  );

  const same = (text === undefined ? [] : unchangedIn(text, rows)).map(
    (entry) => ({ kind: "same", pasal: [entry] }) satisfies SpanEntry
  );

  const ordered = inPasalOrder([...changed, ...same]);

  return markQuiet(
    joinRuns(chapters.length > 0 ? withChapters(ordered, chapters) : ordered)
  );
};

const isDrawn = (row: ComparedPasal) =>
  row.status !== "same" || row.renumbered === true;

/** Whether a bill's pair has pasal that read the same under the same number, which are not
 * drawn as rows but as runs. */
export const hasUnchanged = (rows: readonly ComparedPasal[]) =>
  rows.some((row) => !isDrawn(row));

/**
 * Every pasal of a bill's pair in the pair file's order: the rows that changed, or only their
 * number, as they are; the others (the same words under the same number) gathered into runs of
 * neighbours, their text taken from `text` (one of the two compared documents, found by the
 * pasal's eId; a pasal it lacks is left out); and the BAB each pasal opens.
 */
export const draftSpanEntries = (
  rows: readonly ComparedPasal[],
  text: ReaderText | undefined
) => {
  const articles = new Map(
    articlesOf(text?.body ?? []).map((node) => [node.eId, node])
  );

  const entries: SpanEntry[] = [];
  let opened = 0;

  for (const row of rows) {
    if (isPresent(row.chapter)) {
      opened += 1;
      entries.push({
        kind: "chapter",
        id: `bab-${opened}`,
        title: row.chapter,
      });
    }

    const node = row.eId === undefined ? undefined : articles.get(row.eId);

    if (isDrawn(row)) {
      entries.push({ kind: "changed", row });
    } else if (node !== undefined) {
      entries.push({
        kind: "same",
        pasal: [{ num: node.num ?? row.num, key: row.key, node }],
      });
    }
  }

  return markQuiet(joinRuns(entries));
};

/** Whether the number `num` is the pasal a filter asks for; `pasal` is normalised ("" asks for every pasal). */
export const isNamed = (pasal: string, num: string) =>
  pasal === "" || num.toUpperCase() === pasal;

/** Whether a changed row is the pasal a filter asks for, by any number its columns give it. */
export const rowIsNamed = (row: ComparedPasal, pasal: string) =>
  pasal === "" || numbersOf(row).some((num) => isNamed(pasal, num));

const namedIn = (entry: SpanEntry, pasal: string) => {
  if (entry.kind === "changed") {
    return rowIsNamed(entry.row, pasal) ? 1 : 0;
  }

  return entry.kind === "same"
    ? entry.pasal.filter((one) => isNamed(pasal, one.num)).length
    : 0;
};

/** How many pasal of the entries the filter asks for: the changed rows and the unchanged pasal it names. */
export const namedCount = (entries: readonly SpanEntry[], pasal: string) =>
  entries.reduce((count, entry) => count + namedIn(entry, pasal), 0);

/** "Pasal 76", or "Pasal 76–80" for a run. */
export const runName = (pasal: readonly UnchangedPasal[]) => {
  const first = pasal[0]?.num ?? "";
  const last = pasal.at(-1)?.num ?? first;

  return first === last
    ? `Pasal ${first}`
    : `Pasal ${first}${RANGE_DASH}${last}`;
};

const versionOfHref = (slug: string, href: string) => {
  const collection = `/koleksi/${slug}/`;

  if (href.startsWith(collection)) {
    return {
      from: "collection",
      version: href.slice(collection.length).replace(/\/$/u, "") || LATEST,
    } satisfies TextSource;
  }

  return isLawHref(href)
    ? ({ from: "law", path: href } satisfies TextSource)
    : undefined;
};

/**
 * Which text holds the unchanged pasal. Any chosen version will do, because a pasal no row names
 * reads the same in all of them: the page's own version (read on demand through
 * `collectionTextQuery`) when its row lists a column's id, else the newest column whose listed
 * row has an address to read. A column is matched to its row by id, not date: a column carries
 * its law's own date and a row its merged version's. A merged version without text has no
 * address, so an older column then stands in. Undefined when no column has text to read.
 */
export const textSource = (
  slug: string,
  comparison: Pick<Comparison, "chosen" | "versions">,
  pageDate: string | null,
  listed: readonly ListedVersion[]
) => {
  const columns = comparison.versions.filter((version) =>
    comparison.chosen.includes(version.id)
  );

  const rowOf = (id: string) => listed.find((row) => row.ids.includes(id));

  const pageRow = isPresent(pageDate)
    ? listed.find((row) => row.date === pageDate)
    : undefined;

  if (columns.some((column) => pageRow?.ids.includes(column.id) === true)) {
    return { from: "page" } satisfies TextSource;
  }

  return columns
    .toReversed()
    .map((column) => {
      const href = rowOf(column.id)?.href;

      return isPresent(href) ? versionOfHref(slug, href) : undefined;
    })
    .find((source) => source !== undefined);
};

export interface SpanTextInput {
  slug: string;
  comparison: Comparison | null;
  pageDate: string | null;
  pageVersion: string;
  listed: readonly ListedVersion[];
}

export interface SpanTextReaders {
  collectionText: (
    slug: string,
    version: string
  ) => Promise<{ text: ReaderText } | null>;
  lawText: (path: string) => Promise<{ text: ReaderText } | null>;
}

const readSource = async (
  input: SpanTextInput,
  source: NonNullable<ReturnType<typeof textSource>>,
  readers: SpanTextReaders
) => {
  if (source.from === "law") {
    const law = await readers.lawText(source.path);

    return law?.text ?? undefined;
  }

  const version = source.from === "page" ? input.pageVersion : source.version;
  const collection = await readers.collectionText(input.slug, version);

  return collection?.text;
};

/**
 * Reads the text that holds the pasal a comparison leaves unchanged: the page's own or another
 * collection version's text, or the first version's own law. Undefined when there is no
 * comparison or its columns have no text to read.
 */
export const readSpanText = async (
  input: SpanTextInput,
  readers: SpanTextReaders
) => {
  const source =
    input.comparison === null
      ? undefined
      : textSource(input.slug, input.comparison, input.pageDate, input.listed);

  return source === undefined
    ? undefined
    : await readSource(input, source, readers);
};
