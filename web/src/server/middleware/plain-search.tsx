import type { StartMiddleware } from "@solidjs/vite-plugin";
import { renderToString } from "@solidjs/web";
import * as v from "valibot";

import { PlainSearchResults } from "../../components/plain-search-results.tsx";
import { plainPage, plainShell } from "../../lib/plain-search-shell.ts";
import { searchText } from "../../lib/schemas.ts";
import { PLAIN_SEARCH_PATH } from "../../lib/search-form.ts";
import { searchMatches } from "../../lib/search-matches.ts";
import { readCatalog } from "../records/catalog.ts";

interface Assets {
  fetch: (request: Request) => Promise<Response>;
}

declare module "@solidjs/web" {
  interface RequestEventLocals {
    /** The static assets of this build; the Worker passes its binding. */
    assets?: Assets;
  }
}

const SEARCH_PAGE_PATH = "/cari/";

let shell: Promise<string> | undefined;

const readShell = async (request: Request, assets: Assets | undefined) => {
  const url = new URL(SEARCH_PAGE_PATH, request.url);
  const response = await (assets ?? globalThis).fetch(new Request(url));

  if (!response.ok) {
    throw new Error(`${url.pathname} answered ${response.status}`);
  }

  return plainShell(await response.text());
};

const searchShell = async (request: Request, assets: Assets | undefined) => {
  shell ??= readShell(request, assets);

  try {
    return await shell;
  } catch (error) {
    shell = undefined;
    throw error;
  }
};

/**
 * The results page for a reader without JavaScript (`/cari/hasil/?q=`). It writes the same groups
 * the page with JavaScript shows (`searchMatches`) into the prerendered `/cari/` page, so a request
 * renders only the groups and not the whole app (`docs/performance.md`, 2026-12-09).
 */
export const plainSearch: StartMiddleware = async (event, proceed) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.pathname !== PLAIN_SEARCH_PATH || request.method !== "GET") {
    return await proceed();
  }

  const query = v.parse(searchText, url.searchParams.get("q"));
  const page = await searchShell(request, event.locals.assets);

  const matches =
    query === "" ? undefined : searchMatches(query, await readCatalog());

  const results =
    matches === undefined
      ? ""
      : renderToString(
          () => <PlainSearchResults query={query} matches={matches} />,
          { noScripts: true }
        );

  return new Response(plainPage(page, query, results), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
};
