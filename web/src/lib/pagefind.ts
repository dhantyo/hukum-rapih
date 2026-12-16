export interface SearchHit {
  url: string;
  excerpt: string;
  meta: { title?: string; label?: string };
}

export interface PagefindResult {
  id: string;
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
