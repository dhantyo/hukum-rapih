import type { Catalog } from "./catalog-record.ts";
import {
  hasEveryWord,
  rankRegulations,
  withNamedFirst,
} from "./regulation-search.ts";
import type { RegulationItem } from "./regulations.ts";
import { shortcutMatches } from "./search-matches.ts";
import { isCited, norm, parseCite } from "./search-query.ts";

const LAW_LIMIT = 6;

/** One search of each kind the search understands. */
export const SEARCH_EXAMPLES = [
  { kind: "Nama singkat", query: "UU ITE" },
  { kind: "Pasal", query: "pasal 27 UU ITE" },
  { kind: "Nomor dan tahun", query: "PP 35 tahun 2021" },
  { kind: "Kata kunci", query: "cuti melahirkan" },
];

const lawMatches = (
  query: string,
  items: readonly RegulationItem[],
  named: readonly string[]
) => {
  const cite = parseCite(query);

  const cited =
    cite === undefined ? [] : items.filter((law) => isCited(law.cite, cite));

  if (cited.length > 0) {
    return { laws: cited, isNamed: true };
  }

  const ranked = rankRegulations(items, query);
  const words = norm(query).split(" ");
  const exact = ranked.filter((law) => hasEveryWord(law, words));

  // WARNING: `rankRegulations` gives the whole list back for a query it cannot use, which is no match here.
  const loose = ranked === items ? [] : ranked;

  return {
    laws: withNamedFirst(exact.length > 0 ? exact : loose, items, named),
    isNamed: named.length === 1,
  };
};

/**
 * What the search dialog offers for `query`: the pasal it names, or else the laws and bills that
 * match best, with those that only nearly match left out while others match every word. `direct`
 * says that the query names one law or a pasal, so the first of them is what Enter should open;
 * any other text is words to look for in the full text.
 */
export const quickMatches = (
  query: string,
  catalog: Catalog,
  items: readonly RegulationItem[]
) => {
  if (norm(query) === "") {
    return { articles: [], laws: [], direct: false };
  }

  const { articles, named } = shortcutMatches(query, catalog);

  if (articles.length > 0) {
    return { articles, laws: [], direct: true };
  }

  const { laws, isNamed } = lawMatches(query, items, named);

  return { articles, laws: laws.slice(0, LAW_LIMIT), direct: isNamed };
};
