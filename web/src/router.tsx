import { createRouter, defineRoute, intentPreload } from "@solidjs/router";
import { lazy } from "solid-js";
import * as v from "valibot";

import { preloadLawAddress } from "./lib/law-page.ts";
import { LATEST, lawUrl } from "./lib/paths.ts";
import {
  draftBillQuery,
  draftBillsQuery,
  draftComparisonQuery,
  draftTextQuery,
  lampiranQuery,
  overviewQuery,
  yearQuery,
} from "./lib/queries.ts";
import {
  compareSearch,
  lawVersion,
  regulationsSearch,
  searchPage,
} from "./lib/schemas.ts";
import { prefetchCatalog, prefetchSearch } from "./lib/search-data.ts";

export const Router = createRouter({
  routes: [
    {
      path: "/",
      component: lazy(async () => await import("./routes/home.tsx")),
      preload: () => {
        void overviewQuery();
        void draftBillsQuery();
      },
    },
    {
      path: "/peraturan",
      search: regulationsSearch,
      component: lazy(async () => await import("./routes/peraturan.tsx")),
      preload: () => {
        void overviewQuery();
        void draftBillsQuery();
        prefetchCatalog();
      },
    },
    {
      path: "/uu",
      component: lazy(async () => await import("./routes/law-overview.tsx")),
      preload: () => {
        void overviewQuery();
      },
    },
    defineRoute({
      path: "/uu/tahun/:tahun",
      component: lazy(async () => await import("./routes/law-year.tsx")),
      preload: ({ params }) => {
        void yearQuery(params.tahun);
      },
    }),
    defineRoute({
      path: "/uu/:nomor/:tahun/lampiran/:nomorLampiran/:halaman?",
      component: lazy(async () => await import("./routes/law-lampiran.tsx")),
      preload: ({ params }) => {
        void lampiranQuery(
          lawUrl(params),
          params.nomorLampiran,
          params.halaman ?? "1"
        );
      },
    }),
    defineRoute({
      path: "/uu/:nomor/:tahun/:versi",
      matchFilters: { versi: (versi: string) => v.is(lawVersion, versi) },
      search: compareSearch,
      component: lazy(async () => await import("./routes/law-version.tsx")),
      preload: ({ params, location }) => {
        preloadLawAddress(
          lawUrl(params),
          params.versi,
          v.parse(compareSearch, location.query)
        );
      },
    }),
    defineRoute({
      path: "/uu/:nomor/:tahun",
      search: compareSearch,
      component: lazy(async () => await import("./routes/law.tsx")),
      preload: ({ params, location }) => {
        preloadLawAddress(
          lawUrl(params),
          LATEST,
          v.parse(compareSearch, location.query)
        );
      },
    }),
    {
      path: "/ruu",
      component: lazy(async () => await import("./routes/draft-index.tsx")),
      preload: () => {
        void draftBillsQuery();
      },
    },
    defineRoute({
      path: "/ruu/:slug/beda/:pair",
      component: lazy(
        async () => await import("./routes/draft-comparison.tsx")
      ),
      preload: ({ params }) => {
        void draftComparisonQuery(params.slug, params.pair);
      },
    }),
    defineRoute({
      path: "/ruu/:slug/:doc",
      component: lazy(async () => await import("./routes/draft-document.tsx")),
      preload: ({ params }) => {
        void draftTextQuery(params.slug, params.doc);
      },
    }),
    defineRoute({
      path: "/ruu/:slug",
      component: lazy(async () => await import("./routes/draft.tsx")),
      preload: ({ params }) => {
        void draftBillQuery(params.slug);
      },
    }),
    {
      path: "/cari",
      search: searchPage,
      component: lazy(async () => await import("./routes/search.tsx")),
      preload: prefetchSearch,
    },
    {
      path: "/tentang",
      component: lazy(async () => await import("./routes/about.tsx")),
    },
    {
      path: "*404",
      component: lazy(async () => await import("./routes/not-found.tsx")),
    },
  ],
  preloadLinks: intentPreload(),
});
