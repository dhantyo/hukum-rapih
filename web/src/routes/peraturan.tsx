import { Meta } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import type { RouteProps } from "@solidjs/router";
import {
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  Show,
} from "solid-js";
import * as v from "valibot";

import { FullTextSearch } from "../components/full-text-search.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { RegulationFilters } from "../components/regulation-filters.tsx";
import { RegulationPagination } from "../components/regulation-pagination.tsx";
import { RegulationRows } from "../components/regulation-rows.tsx";
import { SearchBox } from "../components/search-box.tsx";
import {
  ArticleResults,
  CollectionResults,
  SearchGroup,
  searchStyles,
} from "../components/search-results.tsx";
import { useHydrated } from "../lib/after-hydration.ts";
import type { Catalog } from "../lib/catalog-record.ts";
import { queryOf } from "../lib/paths.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
import { rankRegulations } from "../lib/regulation-search.ts";
import {
  availableYears,
  buildCatalogItems,
  buildInitialItems,
  filterRegulations,
  paginateRegulations,
  PERATURAN_PATH,
  REGULATION_JENIS,
  REGULATION_STATUSES,
  regulationsUrl,
} from "../lib/regulations.ts";
import { regulationsSearch, searchText } from "../lib/schemas.ts";
import { corpusRelease, loadCatalog } from "../lib/search-data.ts";
import { shortcutMatches } from "../lib/search-matches.ts";
import { css } from "../styles/css.ts";

const URL_PAUSE_MS = 200;

const NO_FILTER = v.parse(regulationsSearch, {});

const yearOption = (year: number) => ({
  value: String(year),
  label: String(year),
});

type Shown = ReturnType<typeof paginateRegulations>;

const RegulationList = (props: {
  shown: Shown;
  noMatch?: string;
  getHref: (page: number) => string;
}) => (
  <>
    <Show when={props.shown.total === 0 && props.noMatch}>
      {(message) => <p aria-live="polite">{message()}</p>}
    </Show>
    <RegulationRows items={props.shown.items} />
    <RegulationPagination
      page={props.shown.page}
      pageCount={props.shown.pageCount}
      getHref={props.getHref}
    />
  </>
);

const Peraturan = (props: RouteProps<"/peraturan">) => {
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const overview = createMemo(async () => await overviewQuery());
  const drafts = createMemo(async () => await draftBillsQuery());
  const [catalog, setCatalog] = createSignal<Catalog | undefined>(undefined);
  const [failed, setFailed] = createSignal(false);
  const [typed, setTyped] = createSignal<string | undefined>(undefined);
  const [applied, setApplied] = createSignal<string | undefined>(undefined);
  let pause: ReturnType<typeof setTimeout> | undefined;
  let written: string | undefined;

  // WARNING: prerendered pages have no query string, so the text and filters apply only after hydration.
  const search = () =>
    hydrated()
      ? v.parse(regulationsSearch, queryOf(props.location.search))
      : NO_FILTER;

  const addressed = () => search().q;
  const text = () => typed() ?? addressed();
  const query = () => v.parse(searchText, applied() ?? addressed());
  const jenis = createMemo(() => search().jenis);
  const tahun = createMemo(() => search().tahun);
  const status = createMemo(() => search().status);

  const items = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined
      ? buildInitialItems(overview(), drafts())
      : buildCatalogItems(loaded, drafts(), overview().recent);
  });

  const matching = createMemo(() => {
    const narrowed = filterRegulations(items(), search());

    return query() === "" ? narrowed : rankRegulations(narrowed, query());
  });

  const pageOfQuery = () => (query() === addressed() ? search().halaman : 1);

  const shown = createMemo(() =>
    paginateRegulations(matching(), pageOfQuery())
  );

  const shortcuts = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined || query() === ""
      ? undefined
      : shortcutMatches(query(), loaded);
  });

  const othersEmpty = () => {
    const found = shortcuts();

    return (
      found !== undefined &&
      found.articles.length === 0 &&
      found.collections.length === 0 &&
      matching().length === 0
    );
  };

  const yearOptions = () => availableYears(items()).map(yearOption);

  const writeAddress = (next: string) => {
    clearTimeout(pause);
    written = next;
    setApplied(next);

    navigate(regulationsUrl({ ...search(), q: next, halaman: 1 }), {
      replace: true,
      scroll: false,
    });
  };

  createEffect(addressed, (next) => {
    if (next !== written) {
      written = next;
      setTyped(undefined);
      setApplied(undefined);
    }
  });

  onSettled(() => {
    void (async () => {
      try {
        setCatalog(await loadCatalog());
      } catch (error) {
        console.error("Law catalog failed to load", error);
        setFailed(true);
      }
    })();

    return () => {
      clearTimeout(pause);
    };
  });

  return (
    <main>
      <PageTitle>Peraturan</PageTitle>
      <Meta
        name="description"
        content="Undang-undang Republik Indonesia dan rancangan yang sedang dibahas: cari dan saring menurut jenis, tahun dan status."
      />
      <h1>Peraturan</h1>
      <SearchBox
        query={text()}
        onQuery={(value) => {
          setTyped(value);
          clearTimeout(pause);

          pause = setTimeout(() => {
            writeAddress(v.parse(searchText, value));
          }, URL_PAUSE_MS);
        }}
        onSubmit={(value) => {
          setTyped(value);
          writeAddress(value);
        }}
      />
      <RegulationFilters
        jenisOptions={REGULATION_JENIS}
        yearOptions={yearOptions()}
        statusOptions={REGULATION_STATUSES}
        jenis={jenis()}
        tahun={tahun()}
        status={status()}
        resetHref={PERATURAN_PATH}
        onChange={(next) => {
          clearTimeout(pause);
          written = query();

          navigate(
            regulationsUrl(v.parse(regulationsSearch, { ...next, q: query() })),
            { scroll: false }
          );
        }}
      />
      <Show
        when={query() !== ""}
        fallback={
          <RegulationList
            shown={shown()}
            getHref={(next) => regulationsUrl({ ...search(), halaman: next })}
          />
        }
      >
        <div class={css(searchStyles.results)}>
          <Show when={failed()}>
            <output>Katalog peraturan gagal dimuat. Muat ulang halaman.</output>
          </Show>
          <Show when={shortcuts()} keyed>
            {(found) => (
              <>
                <Show when={found.articles.length > 0}>
                  <ArticleResults articles={found.articles} />
                </Show>
                <Show when={found.collections.length > 0}>
                  <CollectionResults collections={found.collections} />
                </Show>
              </>
            )}
          </Show>
          <Show when={catalog() !== undefined}>
            <SearchGroup title="Peraturan">
              <RegulationList
                shown={shown()}
                noMatch="Tidak ada peraturan yang cocok."
                getHref={(next) =>
                  regulationsUrl({ ...search(), q: query(), halaman: next })
                }
              />
            </SearchGroup>
          </Show>
          <FullTextSearch
            release={corpusRelease()}
            query={query()}
            jenis={jenis()}
            tahun={tahun()}
            status={status()}
            othersEmpty={othersEmpty()}
          />
        </div>
      </Show>
    </main>
  );
};

export default Peraturan;
