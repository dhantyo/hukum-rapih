export interface SearchHit {
  url: string;
  excerpt: string;
  raw_content: string;
  filters: Record<string, string[] | undefined>;
  meta: { title?: string; label?: string };
}

export interface PagefindResult {
  id: string;
  score: number;
  data: () => Promise<SearchHit>;
}

export interface PagefindOptions {
  filters: Record<string, string[]>;
}

export interface Pagefind {
  init: () => Promise<void>;
  options: (options: { basePath: string }) => Promise<void>;
  filters: () => Promise<Record<string, Record<string, number>>>;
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

export const isPagefind = (value: unknown): value is Pagefind =>
  typeof value === "object" &&
  value !== null &&
  "init" in value &&
  typeof value.init === "function" &&
  "options" in value &&
  typeof value.options === "function" &&
  "filters" in value &&
  typeof value.filters === "function" &&
  "search" in value &&
  typeof value.search === "function";

/** The folders of the site that hold a Pagefind index: every page's text, and the pasal in force that `/tanya/` quotes. */
type IndexFolder = "search-index" | "ask-index";

const importPagefind = async (release: string, folder: IndexFolder) => {
  // WARNING: keep the full URL, since dev Vite adds ?import to a root-relative import() and refuses /public files.
  const modulePath = new URL(
    `/${folder}/${release}/pagefind.js`,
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

export const loadPagefind = async (
  release: string,
  folder: IndexFolder = "search-index"
) => {
  const key = `${folder}/${release}`;
  const known = loaded.get(key);

  if (known !== undefined) {
    return await known;
  }

  const started = importPagefind(release, folder);
  loaded.set(key, started);

  void started.catch(() => {
    loaded.delete(key);
  });

  return await started;
};
