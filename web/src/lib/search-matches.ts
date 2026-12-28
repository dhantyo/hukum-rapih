import type { Catalog, LawCatalogEntry } from "./catalog-record.ts";
import { baseIdOf } from "./catalog-record.ts";
import { CITE_WORDS } from "./labels.ts";
import { citeOf, isCited, norm, parseCite, pasalOf } from "./search-query.ts";
import { isPresent } from "./text.ts";

const ARTICLE_LIMIT = 3;

const STATUS_LABEL = new Map([
  ["berlaku", "Berlaku"],
  ["dicabut", "Dicabut"],
  ["diubah", "Diubah"],
  ["tidak_berlaku", "Tidak berlaku"],
  ["ruu", "RUU"],
]);

const toSearchLaw = (law: LawCatalogEntry) => {
  const short = isPresent(law.s) ? law.s : null;
  const hasTitle = law.t !== "";

  return {
    url: law.u,
    name: short ?? (hasTitle ? law.t : law.c),
    cite: law.c,
    title: short !== null && hasTitle ? law.t : null,
    status: isPresent(law.st)
      ? { key: law.st, label: STATUS_LABEL.get(law.st) ?? law.st }
      : null,
    changed: law.k,
  };
};

const tokenCache = new Map<string, string[]>();

const tokensOf = (text: string) => {
  const known = tokenCache.get(text);

  if (known !== undefined) {
    return known;
  }

  const tokens = norm(text).split(" ");
  tokenCache.set(text, tokens);

  return tokens;
};

const matchesWords = (query: string) => {
  const words = norm(query)
    .split(" ")
    .filter((word) => word !== "" && !CITE_WORDS.has(word));

  return (text: string) => {
    const candidates = tokensOf(text);

    return (
      words.length > 0 &&
      words.every((word) => candidates.some((token) => token.startsWith(word)))
    );
  };
};

const articleMatches = (query: string, catalog: Catalog) => {
  const article = pasalOf(query);

  if (!article) {
    return [];
  }

  const cite = parseCite(article.rest);
  const match = matchesWords(article.rest);

  const bases = new Set(
    catalog.koleksi
      .filter((group) => group.named && [group.name, ...group.a].some(match))
      .flatMap((group) =>
        group.mem.filter(([, role]) => role === "pokok").map(([id]) => id)
      )
  );

  const matchesLaw = (law: LawCatalogEntry) => {
    if (cite !== undefined) {
      return isCited(law.c, cite);
    }

    return (
      bases.has(law.id) ||
      (isPresent(law.s) && law.m.length === 0 && match(law.s))
    );
  };

  const laws = catalog.laws.filter((law) => law.c !== "RUU" && matchesLaw(law));

  return laws.slice(0, ARTICLE_LIMIT).map((law) => ({
    label: `Pasal ${article.num.toUpperCase()} ${law.s ?? law.c}`,
    url: `${law.u}#pasal-${article.num}`,
    law: toSearchLaw(law),
  }));
};

const namedLaws = (query: string, catalog: Catalog) => {
  const byId = new Map(catalog.laws.map((law) => [law.id, law]));
  const matches = matchesWords(query);

  return catalog.koleksi
    .filter((group) => group.named && [group.name, ...group.a].some(matches))
    .flatMap((group) => byId.get(baseIdOf(group) ?? "")?.u ?? []);
};

export const tokenise = (catalog: Catalog) => {
  for (const law of catalog.laws) {
    tokensOf(law.s ?? "");
  }

  for (const group of catalog.koleksi) {
    for (const text of [group.name, group.t, ...group.a]) {
      tokensOf(text);
    }
  }
};

export type SearchLaw = ReturnType<typeof toSearchLaw>;

export type SearchArticle = ReturnType<typeof articleMatches>[number];

/** What a query names outright: a pasal of a named law, and the addresses of the laws whose common name or alias it is ("UU ITE", "ciptaker"). */
export const shortcutMatches = (query: string, catalog: Catalog) => ({
  articles: articleMatches(query, catalog),
  named: isPresent(citeOf(query)) ? [] : namedLaws(query, catalog),
});
