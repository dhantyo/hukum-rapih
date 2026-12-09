import * as v from "valibot";

import { catalog } from "./catalog-record.ts";
import type {
  Catalog,
  CatalogCollection,
  LawCatalogEntry,
} from "./catalog-record.ts";
import { lawText, tokensOf, wordsOf } from "./search-matches.ts";
import { citeOf, pasalOf } from "./search-query.ts";
import { isPresent } from "./text.ts";

/** Characters of a token that name its shard; a shorter token names its shard whole. */
export const KEY_LENGTH = 4;

/**
 * The part of the catalog one token prefix can reach: the laws and collections that have a token
 * starting with the key, the laws of those collections, and where each stood in the whole catalog
 * (`order`, `korder`), so shards merge back into the order `searchMatches` sorts from.
 */
export const shard = v.object({
  ...catalog.entries,
  order: v.array(v.number()),
  korder: v.array(v.number()),
});

export type Shard = v.InferOutput<typeof shard>;

export const shardKeyOf = (token: string) => token.slice(0, KEY_LENGTH);

export const shardFile = (key: string) => `${key.replaceAll("/", "_")}.json`;

const keysOfTokens = (texts: string[]) =>
  new Set(
    texts.flatMap((text) =>
      tokensOf(text).flatMap((token) =>
        isPresent(token) ? [shardKeyOf(token)] : []
      )
    )
  );

const lawKeys = (law: LawCatalogEntry) =>
  keysOfTokens([lawText(law), law.s ?? ""]);

const collectionKeys = (group: CatalogCollection) =>
  keysOfTokens([group.name, group.t, ...group.a]);

const ascending = (left: number, right: number) => left - right;

const add = (index: Map<string, Set<number>>, key: string, at: number) => {
  const known = index.get(key) ?? new Set<number>();
  known.add(at);
  index.set(key, known);
};

/** Every shard of a catalog, by key. A search reads only the shards of its longest word. */
export const buildShards = (whole: Catalog) => {
  const lawsOf = new Map<string, Set<number>>();
  const groupsOf = new Map<string, Set<number>>();
  const lawIndex = new Map(whole.laws.map((law, index) => [law.id, index]));

  for (const [at, law] of whole.laws.entries()) {
    for (const key of lawKeys(law)) {
      add(lawsOf, key, at);
    }
  }

  for (const [at, group] of whole.koleksi.entries()) {
    for (const key of collectionKeys(group)) {
      add(groupsOf, key, at);

      for (const [id] of group.mem) {
        const member = lawIndex.get(id);

        if (member !== undefined) {
          add(lawsOf, key, member);
        }
      }
    }
  }

  return new Map(
    [...new Set([...lawsOf.keys(), ...groupsOf.keys()])].map((key) => {
      const order = [...(lawsOf.get(key) ?? [])].toSorted(ascending);
      const korder = [...(groupsOf.get(key) ?? [])].toSorted(ascending);

      return [
        key,
        {
          laws: order.map((at) => whole.laws[at]),
          koleksi: korder.map((at) => whole.koleksi[at]),
          order,
          korder,
        },
      ] as const;
    })
  );
};

const prefixOf = (text: string) => {
  const cite = citeOf(text);

  if (isPresent(cite)) {
    return [cite];
  }

  const [longest] = wordsOf(text).toSorted(
    (left, right) => right.length - left.length
  );

  return longest === undefined ? [] : [longest];
};

/**
 * The token prefixes whose shards hold every match of `searchMatches(query)`: a law or collection
 * that matches has a token starting with each of the query's words, so the shards of one word
 * (the longest, the most selective) hold it; a citation names its own token. A "pasal" query
 * also matches on the text after the article number, so that part adds its own prefix.
 */
export const queryPrefixes = (query: string) => {
  const article = pasalOf(query);

  return [
    ...new Set([
      ...prefixOf(query),
      ...(article === undefined ? [] : prefixOf(article.rest)),
    ]),
  ];
};

/** The shard keys of a prefix: a prefix shorter than a key reaches every key that starts with it. */
export const keysOfPrefix = (prefix: string, known: readonly string[]) =>
  prefix.length >= KEY_LENGTH
    ? [shardKeyOf(prefix)]
    : known.filter((key) => key.startsWith(prefix));

export const needsKeyList = (prefixes: readonly string[]) =>
  prefixes.some((prefix) => prefix.length < KEY_LENGTH);

const inOrder = <T>(items: Map<number, T>) =>
  [...items]
    .toSorted(([left], [right]) => left - right)
    .map(([, item]) => item);

/** The shards put back together: the laws and collections they hold, in the order of the whole catalog. */
export const mergeShards = (shards: readonly Shard[]) => {
  const laws = new Map<number, LawCatalogEntry>();
  const koleksi = new Map<number, CatalogCollection>();

  for (const part of shards) {
    for (const [at, law] of part.laws.entries()) {
      laws.set(part.order[at], law);
    }

    for (const [at, group] of part.koleksi.entries()) {
      koleksi.set(part.korder[at], group);
    }
  }

  return { laws: inOrder(laws), koleksi: inOrder(koleksi) } satisfies Catalog;
};
