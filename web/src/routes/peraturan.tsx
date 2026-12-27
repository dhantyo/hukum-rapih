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
import { ListScroll } from "../components/list-scroll.tsx";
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
  countByJenis,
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
    color: color.text,
    display: "inline-flex",
    fontSize: size.sm,
    marginBlockEnd: space.s2,
    minBlockSize: size.tap,
  },
  count: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    minBlockSize: "1.6em",
  },
  atEnd: { marginInlineStart: { default: "auto", [media.phone]: 0 } },
  above: { marginBlockEnd: space.s2 },
  empty: { marginBlockStart: space.s6 },
});

const countText = ({ total, start, end, pageCount }: Shown) => {
  const all = total.toLocaleString("id-ID");

  return pageCount === 1
    ? `${all} peraturan`
    : `${start.toLocaleString("id-ID")}–${end.toLocaleString("id-ID")} dari ${all} peraturan`;
};

const RegulationList = (props: {
  shown: Shown;
  query: string;
  isComplete: boolean;
  getHref: (page: number) => string;
}) => (
  <>
    <ListScroll
      label="Daftar peraturan"
      address={props.getHref(props.shown.page)}
      isComplete={props.isComplete}
    >
      <RegulationRows items={props.shown.items} query={props.query} />
    </ListScroll>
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

  const filledYears = createMemo(
    () =>
      availableYears(filterRegulations(items(), { ...search(), tahun: "" })),
    { equals: (a, b) => a.join(",") === b.join(",") }
  );

  const filledYearOptions = createMemo(() => filledYears().map(yearOption));

  // WARNING: the chosen year can hold no law under the other filters; without its option the picker shows no value.
  const yearOptions = () => {
    const chosen = Number(tahun());

    return chosen === 0 || filledYears().includes(chosen)
      ? filledYearOptions()
      : [yearOption(chosen), ...filledYearOptions()];
  };

  const jenisCounts = createMemo(() =>
    catalog() === undefined || query() !== ""
      ? undefined
      : countByJenis(items(), search())
  );

  const unfilteredHref = () => regulationsUrl({ q: query() });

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
        jenisCounts={jenisCounts()}
        resetHref={unfilteredHref()}
        getJenisHref={(next) =>
          regulationsUrl(
            v.parse(regulationsSearch, {
              ...search(),
              jenis: next,
              halaman: 1,
            })
          )
        }
        onChange={(next) => {
          navigate(
            regulationsUrl(
              v.parse(regulationsSearch, { ...search(), ...next, halaman: 1 })
            ),
            { scroll: false }
          );
        }}
      >
        <Show when={query() === ""}>
          <p class={css(styles.count, styles.atEnd)} aria-live="polite">
            <Show when={catalog() !== undefined}>
              {countText(shown())}
              <Show when={shown().total > 1}>, terbaru dulu</Show>
            </Show>
          </p>
        </Show>
      </RegulationFilters>
      <Show
        when={query() !== ""}
        fallback={
          <Show
            when={catalog() === undefined || shown().total > 0}
            fallback={
              <p class={css(styles.empty)}>
                Tidak ada peraturan yang cocok dengan semua filter ini.
              </p>
            }
          >
            <RegulationList
              shown={shown()}
              query=""
              isComplete={catalog() !== undefined}
              getHref={(next) => regulationsUrl({ ...search(), halaman: next })}
            />
          </Show>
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
              <p class={css(styles.count, styles.above)} aria-live="polite">
                {countText(shown())}
              </p>
              <RegulationList
                shown={shown()}
                query={query()}
                isComplete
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
            unfilteredHref={unfilteredHref()}
            statuses={statuses()}
          />
        </div>
      </Show>
    </main>
  );
};

export default Peraturan;
