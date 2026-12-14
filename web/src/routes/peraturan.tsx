import { Meta } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import type { RouteProps } from "@solidjs/router";
import { createMemo, createSignal, onSettled } from "solid-js";
import * as v from "valibot";

import { PageTitle } from "../components/page-title.tsx";
import { RegulationFilters } from "../components/regulation-filters.tsx";
import { RegulationPagination } from "../components/regulation-pagination.tsx";
import { RegulationRows } from "../components/regulation-rows.tsx";
import { useHydrated } from "../lib/after-hydration.ts";
import type { Catalog } from "../lib/catalog-record.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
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
import { regulationsSearch } from "../lib/schemas.ts";
import { loadCatalog } from "../lib/search-data.ts";

const NO_FILTER = v.parse(regulationsSearch, {});

const yearOption = (year: number) => ({
  value: String(year),
  label: String(year),
});

const Peraturan = (props: RouteProps<"/peraturan">) => {
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const overview = createMemo(async () => await overviewQuery());
  const drafts = createMemo(async () => await draftBillsQuery());
  const [catalog, setCatalog] = createSignal<Catalog | undefined>(undefined);

  // WARNING: prerendered pages have no query string, so the filters apply only after hydration.
  const search = () =>
    hydrated() ? v.parse(regulationsSearch, props.location.query) : NO_FILTER;

  const items = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined
      ? buildInitialItems(overview(), drafts())
      : buildCatalogItems(loaded, drafts(), overview().recent);
  });

  const shown = createMemo(() =>
    paginateRegulations(filterRegulations(items(), search()), search().halaman)
  );

  const yearOptions = () => availableYears(items()).map(yearOption);

  onSettled(() => {
    void (async () => {
      try {
        setCatalog(await loadCatalog());
      } catch (error) {
        console.error("Law catalog failed to load", error);
      }
    })();
  });

  return (
    <main>
      <PageTitle>Peraturan</PageTitle>
      <Meta
        name="description"
        content="Undang-undang Republik Indonesia dan rancangan yang sedang dibahas, dengan filter jenis, tahun dan status."
      />
      <h1>Peraturan</h1>
      <RegulationFilters
        jenisOptions={REGULATION_JENIS}
        yearOptions={yearOptions()}
        statusOptions={REGULATION_STATUSES}
        jenis={search().jenis}
        tahun={search().tahun}
        status={search().status}
        resetHref={PERATURAN_PATH}
        onChange={(next) => {
          navigate(regulationsUrl(v.parse(regulationsSearch, next)), {
            scroll: false,
          });
        }}
      />
      <p aria-live="polite">
        {shown().total.toLocaleString("id-ID")} peraturan
      </p>
      <RegulationRows items={shown().items} />
      <RegulationPagination
        page={shown().page}
        pageCount={shown().pageCount}
        getHref={(page) => regulationsUrl({ ...search(), halaman: page })}
      />
    </main>
  );
};

export default Peraturan;
