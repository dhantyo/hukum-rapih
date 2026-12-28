import { createRouter, defineRoute, intentPreload } from "@solidjs/router";
import { lazy } from "solid-js";
import * as v from "valibot";

import { preloadDraft, preloadDraftComparison } from "./lib/draft-page.ts";
import { preloadLawAddress, preloadLawComparison } from "./lib/law-page.ts";
import { preloadPasalText } from "./lib/pasal-page.ts";
import { LATEST, lawUrl, queryOf } from "./lib/paths.ts";
import {
  draftBillsQuery,
  draftTextQuery,
  lampiranQuery,
  lawFirmsQuery,
  legalAidIndexQuery,
  overviewQuery,
  provinceLegalAidQuery,
  topicQuery,
  topicsQuery,
} from "./lib/queries.ts";
import {
  compareSearch,
  lawFirmsSearch,
  lawRouteFilters,
  pasalRouteFilters,
  regulationsSearch,
} from "./lib/schemas.ts";
import { prefetchCatalog } from "./lib/search-data.ts";

const { versi: _versi, ...lawAddressFilters } = lawRouteFilters;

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
      path: "/topik",
      component: lazy(async () => await import("./routes/topics.tsx")),
      preload: () => {
        void topicsQuery();
      },
    },
    defineRoute({
      path: "/topik/:slug",
      component: lazy(async () => await import("./routes/topic.tsx")),
      preload: ({ params }) => {
        void topicQuery(params.slug);
      },
    }),
    {
      path: "/kantor-hukum",
      search: lawFirmsSearch,
      component: lazy(async () => await import("./routes/law-firms.tsx")),
      preload: () => {
        void lawFirmsQuery();
      },
    },
    {
      path: "/bantuan-hukum",
      component: lazy(async () => await import("./routes/legal-aid.tsx")),
      preload: () => {
        void legalAidIndexQuery();
      },
    },
    defineRoute({
      path: "/bantuan-hukum/:provinsi",
      component: lazy(
        async () => await import("./routes/legal-aid-province.tsx")
      ),
      preload: ({ params }) => {
        void provinceLegalAidQuery(params.provinsi);
      },
    }),
    defineRoute({
      path: "/:jenis/:nomor?/:tahun/lampiran/:nomorLampiran/:halaman?",
      matchFilters: lawAddressFilters,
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
      path: "/:jenis/:nomor?/:tahun/bandingkan",
      matchFilters: lawAddressFilters,
      search: compareSearch,
      component: lazy(async () => await import("./routes/law-compare.tsx")),
      preload: ({ params, location }) => {
        preloadLawComparison(
          lawUrl(params),
          v.parse(compareSearch, queryOf(location.search))
        );
      },
    }),
    defineRoute({
      path: "/:jenis/:nomor?/:tahun/:versi?/pasal/:pasal",
      matchFilters: pasalRouteFilters,
      component: lazy(async () => await import("./routes/law-pasal.tsx")),
      preload: ({ params }) => {
        preloadPasalText(lawUrl(params), params.versi ?? LATEST);
      },
    }),
    defineRoute({
      path: "/:jenis/:nomor?/:tahun/:versi?",
      matchFilters: lawRouteFilters,
      component: lazy(async () => await import("./routes/law.tsx")),
      preload: ({ params }) => {
        preloadLawAddress(lawUrl(params), params.versi ?? LATEST);
      },
    }),
    defineRoute({
      path: "/ruu/:slug/bandingkan",
      search: compareSearch,
      component: lazy(async () => await import("./routes/draft-compare.tsx")),
      preload: ({ params, location }) => {
        preloadDraftComparison(
          params.slug,
          v.parse(compareSearch, queryOf(location.search))
        );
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
        preloadDraft(params.slug);
      },
    }),
    {
      path: "/tentang",
      component: lazy(async () => await import("./routes/about.tsx")),
    },
    {
      path: "/tanya",
      component: lazy(async () => await import("./routes/tanya.tsx")),
    },
    {
      path: "*404",
      component: lazy(async () => await import("./routes/not-found.tsx")),
    },
  ],
  preloadLinks: intentPreload(),
});
