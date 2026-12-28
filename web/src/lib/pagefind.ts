export interface SearchHit {
  url: string;
  excerpt: string;
  meta: { title?: string; label?: string };
}

export interface PagefindResult {
  id: string;
  /** How well the record matches, as Pagefind scores it: the words' share of its text. */
  score: number;
  data: () => Promise<SearchHit>;
}

export interface PagefindOptions {
  filters: Record<string, string[]>;
}

export interface Pagefind {
  init: () => Promise<void>;
  search: (
    query: string,
    options?: PagefindOptions
  ) => Promise<{ results: PagefindResult[] }>;
}

/** The index's filter options for the values the page has selected; an empty value is no filter. */
export const pagefindFilters = (selected: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(selected)
      .filter(([, value]) => value !== "")
      .map(([name, value]) => [name, [value]])
  );

/**
 * The results of one search per word, as one list: a result holds the more weight the more of the
 * words it has, the rarer they are and the better it scores, so "pesangon" counts for more than
 * "pakai". A result that is not in force (its id is not in `current`) holds half.
 */
export const mergeByWeight = (
  searches: readonly PagefindResult[][],
  current: ReadonlySet<string>
) => {
  const merged = new Map<string, { result: PagefindResult; weight: number }>();

  for (const results of searches.toSorted((a, b) => a.length - b.length)) {
    for (const result of results) {
      const known = merged.get(result.id) ?? { result, weight: 0 };
      known.weight +=
        ((current.has(result.id) ? 1 : 0.5) * result.score) / results.length;
      merged.set(result.id, known);
    }
  }

  return [...merged.values()]
    .toSorted((a, b) => b.weight - a.weight)
    .map(({ result }) => result);
};

/** `results` with those in force (`current`, their ids) first, each part in the order it had. */
export const currentFirst = (
  results: readonly PagefindResult[],
  current: ReadonlySet<string>
) => [
  ...results.filter(({ id }) => current.has(id)),
  ...results.filter(({ id }) => !current.has(id)),
];

const isPagefind = (value: unknown): value is Pagefind =>
  typeof value === "object" &&
  value !== null &&
  "init" in value &&
  typeof value.init === "function" &&
  "search" in value &&
  typeof value.search === "function";

const importPagefind = async (release: string) => {
  // WARNING: keep the full URL, since dev Vite adds ?import to a root-relative import() and refuses /public files.
  const modulePath = new URL(
    `/search-index/${release}/pagefind.js`,
    location.origin
  ).href;

  const pagefind: unknown = await import(
    /* @vite-ignore */
    modulePath
  );

  if (!isPagefind(pagefind)) {
    throw new Error(`${modulePath} is not a Pagefind bundle`);
  }

  await pagefind.init();

  return pagefind;
};

const loaded = new Map<string, Promise<Pagefind>>();

export const loadPagefind = async (release: string) => {
  const known = loaded.get(release);

  if (known !== undefined) {
    return await known;
  }

  const started = importPagefind(release);
  loaded.set(release, started);

  void started.catch(() => {
    loaded.delete(release);
  });

  return await started;
};
