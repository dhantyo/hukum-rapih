import uFuzzy from "@leeoniya/ufuzzy";

import type { RegulationItem } from "./regulations.ts";

const OUT_OF_ORDER_TERMS = 5;

// WARNING: `uFuzzy.IntraMode` is a const enum with no run-time object; SingleError is 1.
// SAFETY: 1 is `IntraMode.SingleError`, checked by the typo test in regulation-search.test.ts.
// oxlint-disable-next-line typescript/no-unsafe-enum-assignment
const SINGLE_ERROR = 1 as uFuzzy.IntraMode;

const fuzzy = new uFuzzy({ intraMode: SINGLE_ERROR });

const haystackOf = (item: RegulationItem) =>
  `${item.cite} ${item.short ?? ""} ${item.title}`;

/**
 * The items that match `query` loosely (one typo per word, words in any order, "uu 4 2009" for
 * UU 4/2009), best match first. A query the matcher cannot use leaves the items as they are.
 */
export const rankRegulations = (
  items: readonly RegulationItem[],
  query: string
) => {
  const haystack = items.map(haystackOf);

  const [found, info, order] = fuzzy.search(
    haystack,
    query,
    OUT_OF_ORDER_TERMS,
    haystack.length
  );

  if (found === null) {
    return items;
  }

  const ranked =
    info === null || order === null ? found : order.map((at) => info.idx[at]);

  return ranked.map((at) => items[at]);
};
