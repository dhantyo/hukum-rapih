import uFuzzy from "@leeoniya/ufuzzy";

import { isGone } from "./labels.ts";
import type { RegulationItem } from "./regulations.ts";
import { isCited, norm, parseCite } from "./search-query.ts";

const OUT_OF_ORDER_TERMS = 5;

// WARNING: `uFuzzy.IntraMode` is a const enum with no run-time object; SingleError is 1.
// SAFETY: 1 is `IntraMode.SingleError`, checked by the typo test in regulation-search.test.ts.
// oxlint-disable-next-line typescript/no-unsafe-enum-assignment
const SINGLE_ERROR = 1 as uFuzzy.IntraMode;

const fuzzy = new uFuzzy({ intraMode: SINGLE_ERROR });

const haystackOf = (item: RegulationItem) =>
  `${item.cite} ${item.short ?? ""} ${item.title}`;

/** Whether each of `words` starts a word of the item's citation, short name or title. */
export const hasEveryWord = (
  item: RegulationItem,
  words: readonly string[]
) => {
  const tokens = norm(haystackOf(item)).split(" ");

  return words.every((word) => tokens.some((token) => token.startsWith(word)));
};

// WARNING: a typo match ranks below every exact one, or a misspelt neighbour in force would hide a repealed law the reader named.
const tierOf = (item: RegulationItem, words: readonly string[]) =>
  (hasEveryWord(item, words) ? 0 : 2) + Number(isGone(item.statusKey));

const inForceFirst = (items: readonly RegulationItem[], query: string) => {
  const words = norm(query).split(" ");

  return items
    .map((item) => ({ item, tier: tierOf(item, words) }))
    .toSorted((a, b) => a.tier - b.tier)
    .map(({ item }) => item);
};

/**
 * The items that match `query` loosely (one typo per word, words in any order, "uu 4 2009" for
 * UU 4/2009), best match first, with laws no longer in force after those in force. A citation in
 * any form ("PP 35 tahun 2021") names one law, which comes first whatever its status. A query the matcher cannot use leaves the items as they are.
 */
export const rankRegulations = (
  items: readonly RegulationItem[],
  query: string
) => {
  const cite = parseCite(query);

  const cited =
    cite === undefined ? [] : items.filter((item) => isCited(item.cite, cite));

  const haystack = items.map(haystackOf);

  const [found, info, order] = fuzzy.search(
    haystack,
    query,
    OUT_OF_ORDER_TERMS,
    haystack.length
  );

  if (found === null) {
    return cited.length > 0 ? cited : items;
  }

  const ranked =
    info === null || order === null ? found : order.map((at) => info.idx[at]);

  const matches = ranked.map((at) => items[at]);

  return cite === undefined
    ? inForceFirst(matches, query)
    : [...cited, ...matches.filter((item) => !cited.includes(item))];
};

/** `items` with those at `urls` first: the laws a common name points to ("ciptaker"), taken from `all` when the words alone do not find them. */
export const withNamedFirst = (
  items: readonly RegulationItem[],
  all: readonly RegulationItem[],
  urls: readonly string[]
) => {
  const named = new Set(urls);

  return [
    ...all.filter((item) => named.has(item.u)),
    ...items.filter((item) => !named.has(item.u)),
  ];
};
