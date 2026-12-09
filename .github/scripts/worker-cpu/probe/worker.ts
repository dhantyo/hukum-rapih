// A probe Worker that splits the cost of a catalog search into steps, to see where the CPU goes on
// real Cloudflare. Each route does its step and every step before it, once per request, with no
// cache: /noop (isolate and request), /r2 (read the release and the catalog text), /json (JSON.parse),
// /valibot (the catalog schema), /tokens (normalise every law once), /search?q= (the matching).
// It only reads the corpus bucket. Not part of the site.

import { catalog } from "../../../../web/src/lib/catalog-record.ts";
import { searchMatches, tokenise } from "../../../../web/src/lib/search-matches.ts";
import { parse } from "../../../../web/node_modules/valibot";

interface Env {
  CORPUS: {
    get: (key: string) => Promise<{ text: () => Promise<string> } | null>;
  };
}

const STEPS = ["noop", "r2", "json", "valibot", "tokens", "search"] as const;

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const step = STEPS.indexOf(url.pathname.slice(1) as (typeof STEPS)[number]);

    if (step < 0) {
      return new Response("unknown", { status: 404 });
    }

    if (step === 0) {
      return new Response("ok");
    }

    const release = (await (await env.CORPUS.get("active-release"))?.text())?.trim();
    const text = await (
      await env.CORPUS.get(`releases/${release}/law-catalog.json`)
    )?.text();

    if (step === 1 || text === undefined) {
      return new Response(String(text?.length));
    }

    const json: unknown = JSON.parse(text);

    if (step === 2) {
      return new Response(String(Array.isArray(json)));
    }

    const parsed = parse(catalog, json);

    if (step === 3) {
      return new Response(String(parsed.laws.length));
    }

    tokenise(parsed);

    if (step === 4) {
      return new Response("tokens");
    }

    const found = searchMatches(url.searchParams.get("q") ?? "pajak", parsed);

    return new Response(String(found.laws.length));
  },
};
