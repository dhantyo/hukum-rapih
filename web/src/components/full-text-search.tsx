import * as stylex from "@stylexjs/stylex";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import * as v from "valibot";

import { loadPagefind, pagefindFilters } from "../lib/pagefind.ts";
import type { PagefindResult, SearchHit } from "../lib/pagefind.ts";
import { searchHitLink } from "../lib/schemas.ts";
import {
  excerptParts,
  hitTitle,
  isRelated,
  searchWords,
  withoutHeading,
} from "../lib/search-excerpt.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { SearchGroup, SearchMore, searchStyles } from "./search-results.tsx";

interface SearchPage {
  url: string;
  title: string;
  hits: { url: string; label: string; excerpt: string }[];
}

interface Found {
  results: PagefindResult[];
  phrases: number;
  words: string[];
}

const PAGE_LIMIT = 10;
const BATCH_SIZE = 10;
const HIT_LIMIT = 500;
const HITS_PER_PAGE = 3;

const styles = stylex.create({
  count: {
    margin: `0 0 ${space.s2}`,
    color: color.textMuted,
    fontSize: size.sm,
  },
  subs: {
    margin: 0,
    listStyle: "none",
    paddingBlock: 0,
    borderInlineStartColor: color.line,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    marginBlockStart: space.s2,
    paddingInlineEnd: 0,
    paddingInlineStart: space.s4,
  },
  sub: { marginBlockEnd: space.s2 },
  subLink: { fontSize: size.sm, fontWeight: 600 },
  excerpt: {
    margin: `${space.s1} 0 0`,
    color: color.textMuted,
    fontSize: size.sm,
  },
  mark: {
    backgroundColor: color.line,
    color: color.text,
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
    pagefind.search(isLoose ? `"${query.trim()}"` : query, options),
    isLoose
      ? pagefind.search(words.join(" "), options)
      : Promise.resolve({ results: [] }),
  ]);

  const seen = new Set(phrase.results.map((result) => result.id));

  return {
    results: [
      ...phrase.results,
      ...loose.results.filter((result) => !seen.has(result.id)),
    ],
    phrases: phrase.results.length,
    words,
  };
};

const countText = (found: Found) => {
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
    <For each={excerptParts(props.html)}>
      {(part) => (
        <Show when={part.marked} fallback={part.text}>
          <mark class={css(styles.mark)}>{part.text}</mark>
        </Show>
      )}
    </For>
  </p>
);

const SearchResult = (props: { page: SearchPage }) => (
  <li class={css(searchStyles.item)}>
    <a class={css(searchStyles.name, linkStyles.base)} href={props.page.url}>
      {props.page.title}
    </a>
    <ul class={css(styles.subs)}>
      <For each={props.page.hits.slice(0, HITS_PER_PAGE)}>
        {(hit) => (
          <li class={css(styles.sub)}>
            <a class={css(styles.subLink, linkStyles.base)} href={hit.url}>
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
        <output class={css(searchStyles.results)}>
          <p>
            Tidak ada hasil untuk &quot;{props.query}&quot;. Periksa ejaannya,
            coba kata lain, atau cari dengan nomor (mis. 4/2009).
          </p>
        </output>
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
              {(page) => <SearchResult page={page} />}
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
