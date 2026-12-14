import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { byNumber } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import type { ComparedPasal } from "./compared-pasal.ts";
import { pasalKey } from "./display.ts";
import { isPresent } from "./text.ts";

/** A pasal of the compared span that reads the same in every column. */
export interface UnchangedPasal {
  num: string;
  key: string;
  node: AknNode;
}

/** One stop in the comparison, in pasal order: a pasal that differs, or a run of neighbouring
 * pasal that do not. */
export type SpanEntry =
  | { kind: "changed"; row: ComparedPasal }
  | { kind: "same"; pasal: UnchangedPasal[] };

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

const entryNum = (entry: SpanEntry) =>
  entry.kind === "changed" ? entry.row.num : (entry.pasal[0]?.num ?? "");

const inPasalOrder = (entries: readonly SpanEntry[]) =>
  entries.toSorted((x, y) => byNumber(entryNum(x), entryNum(y)));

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
 * neighbours. `pasal` narrows both to one number ("" keeps all). Without `text` only the rows
 * remain.
 */
export const spanEntries = (
  rows: readonly ComparedPasal[],
  text: ReaderText | undefined,
  pasal: string
) => {
  const wanted = (num: string) => pasal === "" || num.toUpperCase() === pasal;

  const changed = rows.flatMap((row) =>
    wanted(row.num) ? [{ kind: "changed", row } satisfies SpanEntry] : []
  );

  const same = (text === undefined ? [] : unchangedIn(text, rows)).flatMap(
    (entry) =>
      wanted(entry.num)
        ? [{ kind: "same", pasal: [entry] } satisfies SpanEntry]
        : []
  );

  return joinRuns(inPasalOrder([...changed, ...same]));
};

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

  return href.startsWith("/uu/")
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
