import * as stylex from "@stylexjs/stylex";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import * as v from "valibot";

import {
  currentFirst,
  loadPagefind,
  mergeByWeight,
  pagefindFilters,
} from "../lib/pagefind.ts";
import type {
  Pagefind,
  PagefindOptions,
  PagefindResult,
  SearchHit,
} from "../lib/pagefind.ts";
import { lawOf } from "../lib/paths.ts";
import { searchHitLink } from "../lib/schemas.ts";
import {
  excerptParts,
  hitTitle,
  isRelated,
  searchWords,
  tellingWords,
  withoutHeading,
} from "../lib/search-excerpt.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { MarkedText } from "./marked-text.tsx";
import { SearchGroup, SearchMore, searchStyles } from "./search-results.tsx";
import { StatusLabel } from "./status-label.tsx";

interface SearchPage {
  url: string;
  title: string;
  hits: { url: string; label: string; excerpt: string }[];
}

interface Found {
  results: PagefindResult[];
  phrases: number;
  words: string[];
  hasOnlySomeWords: boolean;
}

const PAGE_LIMIT = 10;
const BATCH_SIZE = 10;
const HIT_LIMIT = 500;
const HITS_PER_PAGE = 3;
const STATUS_LIMIT = 5000;

const styles = stylex.create({
  searching: {
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
    marginBlockStart: space.s6,
  },
  count: {
    margin: `0 0 ${space.s2}`,
    color: color.textMuted,
    fontSize: size.sm,
  },
  head: {
    alignItems: "baseline",
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  title: { maxInlineSize: "60rem" },
  status: { color: color.textMuted, fontSize: size.sm },
  subs: {
    margin: 0,
    listStyle: "none",
    paddingBlock: 0,
    borderInlineStartColor: color.line,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    marginBlockStart: space.s2,
    maxInlineSize: "60rem",
    paddingInlineEnd: 0,
    paddingInlineStart: space.s4,
  },
  sub: { marginBlockEnd: space.s2 },
  subLink: {
    textDecoration: { default: "none", ":hover": "underline" },
    color: color.text,
    fontSize: size.sm,
    fontWeight: 600,
  },
  unfiltered: { color: color.text },
  excerpt: {
    margin: `${space.s1} 0 0`,
    color: color.textMuted,
    fontSize: size.sm,
  },
  rest: { margin: 0, color: color.textMuted, fontSize: size.sm },
});

const groupByPage = (hits: SearchHit[]) => {
  const pages = new Map<string, SearchPage>();

  for (const hit of hits) {
    const [url] = hit.url.split("#");

    const page = pages.get(url) ?? {
      url,
      title: hitTitle(url, hit.meta.title ?? url),
      hits: [],
    };

    page.hits.push({
      url: hit.url,
      label: hit.meta.label ?? hit.url,
      excerpt: withoutHeading(hit.excerpt),
    });

    pages.set(url, page);
  }

  return [...pages.values()];
};

const IN_FORCE = "berlaku";

const searchWithStatus = async (
  pagefind: Pagefind,
  query: string,
  options: PagefindOptions
) => {
  const { results } = await pagefind.search(query, options);

  // WARNING: telling the status takes a second search, seconds long for a word on tens of thousands of records, so such results keep Pagefind's order.
  if ("status" in options.filters || results.length > STATUS_LIMIT) {
    return { results, current: new Set(results.map(({ id }) => id)) };
  }

  const inForce = await pagefind.search(query, {
    filters: { ...options.filters, status: [IN_FORCE] },
  });

  return { results, current: new Set(inForce.results.map(({ id }) => id)) };
};

const findSomeWords = async (
  pagefind: Pagefind,
  words: readonly string[],
  options: PagefindOptions
) => {
  const searches = await Promise.all(
    tellingWords(words).map(
      async (word) => await searchWithStatus(pagefind, word, options)
    )
  );

  return mergeByWeight(
    searches.map(({ results }) => results),
    new Set(searches.flatMap(({ current }) => [...current]))
  );
};

const findResults = async (
  release: string,
  query: string,
  selected: Record<string, string>
) => {
  const pagefind = await loadPagefind(release);
  const options = { filters: pagefindFilters(selected) };
  const words = searchWords(query);
  const isLoose = words.length > 1 && !query.includes('"');

  const [phrase, loose] = await Promise.all([
    searchWithStatus(pagefind, isLoose ? `"${query.trim()}"` : query, options),
    isLoose
      ? searchWithStatus(pagefind, words.join(" "), options)
      : Promise.resolve({ results: [], current: new Set<string>() }),
  ]);

  const seen = new Set(phrase.results.map((result) => result.id));

  const results = [
    ...currentFirst(phrase.results, phrase.current),
    ...currentFirst(
      loose.results.filter((result) => !seen.has(result.id)),
      loose.current
    ),
  ];

  const hasOnlySomeWords = isLoose && results.length === 0;

  return {
    results: hasOnlySomeWords
      ? await findSomeWords(pagefind, words, options)
      : results,
    phrases: phrase.results.length,
    words,
    hasOnlySomeWords,
  };
};

const countText = (found: Found) => {
  if (found.hasOnlySomeWords) {
    return "Tidak ada bagian yang memuat semua kata ini. Yang berikut memuat sebagian.";
  }

  const total = found.results.length;

  if (found.phrases === total || found.phrases === 0) {
    return `${total} bagian peraturan memuat ${found.words.length > 1 ? "kata-kata" : "kata"} ini.`;
  }

  return `${found.phrases} bagian memuat frasa ini persis; ${total - found.phrases} lainnya memuat semua katanya.`;
};

const loadHits = async (
  found: Found,
  loaded: SearchHit[],
  from: number,
  pages: number,
  publish: (hits: SearchHit[], next: number) => boolean
) => {
  const last = Math.min(found.results.length, HIT_LIMIT);

  if (from >= last || groupByPage(loaded).length >= pages) {
    return;
  }

  const batch = found.results.slice(from, from + BATCH_SIZE);

  const read = await Promise.all(
    batch.map(async (result) => await result.data())
  );

  const hits = [
    ...loaded,
    ...read.filter(
      (hit) =>
        v.is(searchHitLink, hit.url) && isRelated(hit.excerpt, found.words)
    ),
  ];

  const next = from + BATCH_SIZE;

  if (publish(hits, next)) {
    await loadHits(found, hits, next, pages, publish);
  }
};

const Excerpt = (props: { html: string }) => (
  <p class={css(styles.excerpt)}>
    <MarkedText parts={excerptParts(props.html)} />
  </p>
);

const SearchResult = (props: {
  page: SearchPage;
  status?: { key: string; label: string };
}) => (
  <li class={css(searchStyles.item)}>
    <div class={css(styles.head)}>
      <a
        class={css(linkStyles.base, searchStyles.name, styles.title)}
        href={props.page.url}
      >
        {props.page.title}
      </a>
      <Show when={props.status}>
        {(status) => (
          <span class={css(styles.status)}>
            <StatusLabel statusKey={status().key} label={status().label} />
          </span>
        )}
      </Show>
    </div>
    <ul class={css(styles.subs)}>
      <For each={props.page.hits.slice(0, HITS_PER_PAGE)}>
        {(hit) => (
          <li class={css(styles.sub)}>
            <a class={css(linkStyles.base, styles.subLink)} href={hit.url}>
              {hit.label}
            </a>
            <Excerpt html={hit.excerpt} />
          </li>
        )}
      </For>
    </ul>
    <Show when={props.page.hits.length > HITS_PER_PAGE}>
      <p class={css(styles.rest)}>
        dan {props.page.hits.length - HITS_PER_PAGE} bagian lain di peraturan
        ini
      </p>
    </Show>
  </li>
);

/**
 * The full-text hits for `query`, narrowed by the jenis, tahun and status the page has selected
 * ("" is no filter). `othersEmpty` says that nothing else on the page matched, so a search with no
 * hits shows the one "no results" message. The hits of the last search stay, dimmed, until the
 * first of the new ones are read (a batch whose hits are all unrelated replaces nothing).
 */
export const FullTextSearch = (props: {
  release: string;
  query: string;
  jenis: string;
  tahun: string;
  status: string;
  othersEmpty: boolean;
  /** The same search without the filters. */
  unfilteredHref: string;
  /** The status of each law by its address, shown under a result's title. */
  statuses: ReadonlyMap<string, { key: string; label: string }>;
}) => {
  const [hits, setHits] = createSignal<SearchHit[]>([]);
  const [found, setFound] = createSignal<Found | undefined>(undefined);
  const [cursor, setCursor] = createSignal(0);
  const [shown, setShown] = createSignal(PAGE_LIMIT);
  const [busy, setBusy] = createSignal(false);

  const [finished, setFinished] = createSignal<string | undefined>(undefined);
  const [failed, setFailed] = createSignal<string | undefined>(undefined);

  const key = () =>
    JSON.stringify([props.query, props.jenis, props.tahun, props.status]);

  const hasFilter = () =>
    props.jenis !== "" || props.tahun !== "" || props.status !== "";

  const state = () => {
    if (failed() === key()) {
      return "error";
    }

    return finished() === key() ? "done" : "loading";
  };

  const pages = createMemo(() => groupByPage(hits()));

  const hasMore = () => {
    const current = found();

    return (
      pages().length > shown() ||
      (current !== undefined &&
        cursor() < Math.min(current.results.length, HIT_LIMIT))
    );
  };

  createEffect(
    () => ({
      release: props.release,
      query: props.query,
      selected: {
        jenis: props.jenis,
        tahun: props.tahun,
        status: props.status,
      },
      key: key(),
    }),
    ({ release, query, selected, key: searched }) => {
      let cancelled = false;

      const search = async () => {
        try {
          const result = await findResults(release, query, selected);

          if (cancelled) {
            return;
          }

          let replaced = false;

          const show = (loaded: SearchHit[], next: number) => {
            if (!replaced) {
              replaced = true;
              setFound(result);
              setShown(PAGE_LIMIT);
            }

            setHits(loaded);
            setCursor(next);
          };

          await loadHits(result, [], 0, PAGE_LIMIT, (loaded, next) => {
            if (!cancelled && (replaced || loaded.length > 0)) {
              show(loaded, next);
            }

            return !cancelled;
          });

          if (!cancelled) {
            if (!replaced) {
              show([], 0);
            }

            setFinished(searched);
          }
        } catch (error) {
          if (cancelled) {
            return;
          }

          console.error("Pagefind search failed", error);
          setHits([]);
          setFailed(searched);
        }
      };

      void search();

      return () => {
        cancelled = true;
      };
    }
  );

  const showMore = async () => {
    const current = found();

    if (current === undefined || busy()) {
      return;
    }

    const wanted = shown() + PAGE_LIMIT;
    setBusy(true);

    try {
      await loadHits(current, hits(), cursor(), wanted, (loaded, next) => {
        setHits(loaded);
        setCursor(next);

        return true;
      });

      setShown(wanted);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Show when={state() === "error"}>
        <output>Pencarian teks gagal. Coba lagi.</output>
      </Show>
      <Show
        when={state() === "done" && pages().length === 0 && props.othersEmpty}
      >
        <output>
          <Show
            when={hasFilter()}
            fallback={
              <p>
                Tidak ada hasil untuk &quot;{props.query}&quot;. Periksa
                ejaannya, coba kata lain, atau cari dengan nomor (mis. 4/2009).
              </p>
            }
          >
            <p>
              Tidak ada hasil untuk &quot;{props.query}&quot; dengan filter ini.{" "}
              <a
                class={css(linkStyles.base, styles.unfiltered)}
                href={props.unfilteredHref}
              >
                Cari tanpa filter
              </a>
            </p>
          </Show>
        </output>
      </Show>
      <Show when={state() === "loading" && pages().length === 0}>
        <output class={css(styles.searching)}>Mencari di teks lengkap…</output>
      </Show>
      <Show when={pages().length > 0}>
        <SearchGroup title="Teks lengkap" busy={state() === "loading"}>
          <Show when={found()} keyed>
            {(current) => (
              <output class={css(styles.count)}>{countText(current)}</output>
            )}
          </Show>
          <ul class={css(searchStyles.list)}>
            <For each={pages().slice(0, shown())}>
              {(page) => (
                <SearchResult
                  page={page}
                  status={props.statuses.get(lawOf(page.url) ?? "")}
                />
              )}
            </For>
          </ul>
          <Show when={hasMore()}>
            <SearchMore
              onClick={() => {
                void showMore();
              }}
            />
          </Show>
        </SearchGroup>
      </Show>
    </>
  );
};
