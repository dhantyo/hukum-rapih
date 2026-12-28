import { readFileSync } from "node:fs";
import nodePath from "node:path";

import { serverFunctions } from "@solidjs/prerender/integration";
import solid from "@solidjs/vite-plugin";
import stylex from "@stylexswc/unplugin/vite";
import { fontless } from "fontless";
import { report } from "prerender-crawler";
import { prerender } from "prerender-crawler/vite";
import Icons from "unplugin-icons/vite";
import * as v from "valibot";
import { defineConfig } from "vitest/config";

import { draftUrl } from "./src/lib/paths.ts";
import { staticPagePath } from "./src/lib/schemas.ts";
import { PASAL_SHELL } from "./src/server/pasal-shell.ts";

const corpusRelease = () => {
  const directory = process.env.HUKUM_CORPUS_DIR;

  return directory === undefined
    ? ""
    : readFileSync(nodePath.join(directory, "active-release"), "utf-8").trim();
};

const readListing = <Schema extends v.GenericSchema>(
  schema: Schema,
  key: string
) => {
  try {
    const text = readFileSync(
      nodePath.join(
        process.env.HUKUM_CORPUS_DIR ?? "",
        "releases",
        corpusRelease(),
        key
      ),
      "utf-8"
    );

    const parsed = v.safeParse(schema, JSON.parse(text));

    return parsed.success ? parsed.output : null;
  } catch {
    return null;
  }
};

const catalogLaws = v.object({
  laws: v.array(v.object({ u: v.string() })),
});

const draftListing = v.array(v.object({ slug: v.string() }));

const listedPages = () => [
  ...(readListing(catalogLaws, "law-catalog.json")?.laws.map(({ u }) => u) ??
    []),
  ...(readListing(draftListing, "listings/drafts.json")?.map(({ slug }) =>
    draftUrl(slug)
  ) ?? []),
];

const everyLinkedPageRenders = {
  name: "every-linked-page-renders",
  teardown: ({ skipped }: { skipped: readonly { path: string }[] }) => {
    if (skipped.length > 0) {
      throw new Error(
        `Pages that did not render: ${skipped.map(({ path }) => path).join(", ")}`
      );
    }
  },
};

const slashed = (path: string) => (path.endsWith("/") ? path : `${path}/`);

export default defineConfig({
  plugins: [
    fontless({
      families: [
        { name: "Public Sans", preload: true },
        { name: "Atkinson Hyperlegible Next", preload: true },
        { name: "Source Serif 4", preload: false },
        { name: "Literata", preload: false },
      ],
      defaults: { weights: ["100 900"], styles: ["normal"] },
      assets: { prefix: "/assets/_fonts" },
    }),
    stylex({ useCSSLayers: true, useCssPlaceholder: true }),
    Icons({ compiler: "solid" }),
    solid({
      start: {
        middleware: "./src/middleware.ts",
        clientSetup: "./src/client-setup.ts",
        document: "./src/document.tsx",
        renderMode: "async",
        nodeServer: true,
      },
      ssr: true,
      serverFunctions: { components: true },
      diagnostics: true,
    }),
    prerender({
      mode: "hybrid",
      emitPages: true,
      pages: [
        "/",
        "/tentang/",
        "/tanya/",
        "/peraturan/",
        "/topik/",
        "/bantuan-hukum/",
        "/kantor-hukum/",
        PASAL_SHELL,
        ...listedPages(),
      ],
      concurrency: 4,
      filter: (path) =>
        v.is(staticPagePath, slashed(path)) || slashed(path) === PASAL_SHELL,
      failOnError: false,
      // WARNING: prerender-crawler 0.3.0 keeps every page until the crawl ends, and a page's Response holds its whole render (decision 0076).
      onRendered: (page) => {
        page.html = "";
        page.response = new Response(null, {
          status: page.response.status,
          headers: page.response.headers,
        });
      },
      integrations: [
        serverFunctions(),
        everyLinkedPageRenders,
        report({ filename: "../prerender-report.json" }),
      ],
    }),
  ],
  define: {
    "import.meta.env.CORPUS_RELEASE": JSON.stringify(corpusRelease()),
  },
  server: { port: 3000 },
  optimizeDeps: { exclude: ["@ui-sdk/core"] },
  build: {
    target: ["chrome87", "edge88", "firefox78", "safari14"],
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // WARNING: in the entry chunk the polyfills run after every chunk it imports (decision 0074).
          groups: [
            {
              name: "polyfills",
              test: /client-setup|[\\/]core-js[\\/]/u,
              priority: 100,
            },
          ],
        },
      },
    },
  },
  test: { passWithNoTests: true },
});
