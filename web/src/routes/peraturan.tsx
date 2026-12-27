import { Meta } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import {
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  Show,
} from "solid-js";
import * as v from "valibot";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { FullTextSearch } from "../components/full-text-search.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { RegulationFilters } from "../components/regulation-filters.tsx";
import { RegulationPagination } from "../components/regulation-pagination.tsx";
import { RegulationRows } from "../components/regulation-rows.tsx";
import {
  ArticleResults,
  SearchGroup,
  searchStyles,
} from "../components/search-results.tsx";
import { useHydrated } from "../lib/after-hydration.ts";
import type { Catalog } from "../lib/catalog-record.ts";
import { queryOf } from "../lib/paths.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
import { rankRegulations, withNamedFirst } from "../lib/regulation-search.ts";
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
import { focusResults } from "../lib/results-focus.ts";
import { regulationsSearch } from "../lib/schemas.ts";
import { corpusRelease, loadCatalog } from "../lib/search-data.ts";
import { shortcutMatches } from "../lib/search-matches.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const NO_FILTER = v.parse(regulationsSearch, {});

const yearOption = (year: number) => ({
  value: String(year),
  label: String(year),
});

type Shown = ReturnType<typeof paginateRegulations>;

const styles = stylex.create({
  heading: { outline: "none", overflowWrap: "anywhere" },
  results: {
    fontSize: { default: size.xxl, [media.phone]: size.xl },
    marginBlockEnd: 0,
  },
  clear: {
    alignItems: "center",
    display: "inline-flex",
    fontSize: size.sm,
    marginBlockEnd: space.s2,
    minBlockSize: size.tap,
  },
  count: {
    marginBlock: `${space.s3} ${space.s2}`,
    color: color.textMuted,
    fontSize: size.sm,
    minBlockSize: "1.6em",
  },
});

const countText = ({ total, start, end, pageCount }: Shown) => {
  const all = total.toLocaleString("id-ID");

  if (total === 0) {
    return "Tidak ada peraturan yang cocok dengan filter ini.";
  }

  return pageCount === 1
    ? `${all} peraturan`
    : `${start.toLocaleString("id-ID")}–${end.toLocaleString("id-ID")} dari ${all} peraturan`;
};

const RegulationList = (props: {
  shown: Shown;
  query: string;
  hasEveryLaw: boolean;
  getHref: (page: number) => string;
}) => (
  <>
    <p class={css(styles.count)} aria-live="polite">
      <Show when={props.hasEveryLaw}>{countText(props.shown)}</Show>
    </p>
    <RegulationRows items={props.shown.items} query={props.query} />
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
  let heading: HTMLElement | undefined;

  // WARNING: prerendered pages have no query string, so the text and filters apply only after hydration.
  const search = () =>
    hydrated()
      ? v.parse(regulationsSearch, queryOf(props.location.search))
      : NO_FILTER;

  const query = createMemo(() => search().q);
  const jenis = createMemo(() => search().jenis);
  const tahun = createMemo(() => search().tahun);
  const status = createMemo(() => search().status);

  const items = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined
      ? buildInitialItems(overview(), drafts())
      : buildCatalogItems(loaded, drafts(), overview().recent);
  });

  const shortcuts = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined || query() === ""
      ? undefined
      : shortcutMatches(query(), loaded);
  });

  const matching = createMemo(() => {
    const narrowed = filterRegulations(items(), search());

    return query() === ""
      ? narrowed
      : withNamedFirst(
          rankRegulations(narrowed, query()),
          narrowed,
          shortcuts()?.named ?? []
        );
  });

  const shown = createMemo(() =>
    paginateRegulations(matching(), search().halaman)
  );

  const othersEmpty = () => {
    const found = shortcuts();

    return (
      found !== undefined &&
      found.articles.length === 0 &&
      matching().length === 0
    );
  };

  const statuses = createMemo(
    () =>
      new Map(
        items().flatMap(({ u, statusKey: key, statusLabel: label }) =>
          key !== null && label !== null ? [[u, { key, label }] as const] : []
        )
      )
  );

  const title = () =>
    query() === "" ? "Peraturan" : `Hasil untuk "${query()}"`;

  const crumbs = () =>
    query() === ""
      ? [{ label: "Peraturan" }]
      : [{ href: PERATURAN_PATH, label: "Peraturan" }, { label: "Pencarian" }];

  const yearOptions = () => availableYears(items()).map(yearOption);

  createEffect(query, () => {
    focusResults(heading);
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
  });

  return (
    <main>
      <PageTitle>{title()}</PageTitle>
      <Meta
        name="description"
        content="Undang-undang Republik Indonesia dan rancangan yang sedang dibahas: cari dan saring menurut jenis, tahun dan status."
      />
      <Breadcrumbs crumbs={crumbs()} />
      <h1
        class={css(styles.heading, query() !== "" && styles.results)}
        tabindex="-1"
        ref={(element: HTMLElement) => {
          heading = element;
        }}
      >
        {title()}
      </h1>
      <Show when={query() !== ""}>
        <a
          class={css(linkStyles.base, styles.clear)}
          href={regulationsUrl({ ...search(), q: "", halaman: 1 })}
        >
          Hapus pencarian
        </a>
      </Show>
      <RegulationFilters
        jenisOptions={REGULATION_JENIS}
        yearOptions={yearOptions()}
        statusOptions={REGULATION_STATUSES}
        jenis={jenis()}
        tahun={tahun()}
        status={status()}
        resetHref={PERATURAN_PATH}
        onChange={(next) => {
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
            query=""
            hasEveryLaw={catalog() !== undefined}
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
                  <ArticleResults articles={found.articles} query={query()} />
                </Show>
              </>
            )}
          </Show>
          <Show when={catalog() !== undefined && shown().total > 0}>
            <SearchGroup title="Peraturan">
              <RegulationList
                shown={shown()}
                query={query()}
                hasEveryLaw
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
            statuses={statuses()}
          />
        </div>
      </Show>
    </main>
  );
};

export default Peraturan;
