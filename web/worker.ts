import { handleRequest } from "./dist/server/server.js";
import type { CorpusBucket } from "./src/server/corpus.ts";
import {
  SITE_ENCODING,
  siteFileOf,
  siteReleaseKey,
} from "./src/server/site.ts";

interface Env {
  CORPUS: CorpusBucket;
  SITE_BUILD?: string;
}

interface SiteFile {
  key: string;
  type: string;
}

const POINTER_TTL_MS = 60_000;

let pointer: { release: Promise<string | null>; readAt: number } | undefined;

const readPointer = async (env: Env, build: string) => {
  const object = await env.CORPUS.get(siteReleaseKey(build));

  if (object === null) {
    return null;
  }

  const text = await object.text();

  return text.trim();
};

const siteRelease = async (env: Env, build: string) => {
  const now = Date.now();

  if (pointer === undefined || now - pointer.readAt > POINTER_TTL_MS) {
    const release = readPointer(env, build);

    pointer = { release, readAt: now };
    release.catch(() => {
      pointer = undefined;
    });
  }

  return await pointer.release;
};

const plainPage = (status: number, text: string) =>
  new Response(
    `<!DOCTYPE html><html lang="id"><meta charset="utf-8"><title>${text}</title><p>${text} <a href="/">Beranda</a></p></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );

const isUnchanged = (request: Request, etag: string) =>
  request.headers
    .get("If-None-Match")
    ?.split(",")
    .some((candidate) => candidate.trim() === etag) === true;

const serveSiteFile = async (
  request: Request,
  env: Env,
  release: string | null,
  file: SiteFile
) => {
  if (release === null) {
    return plainPage(503, "Situs sedang diperbarui. Coba lagi sebentar lagi.");
  }

  const object = await env.CORPUS.get(`releases/${release}/${file.key}`);

  if (object === null) {
    return plainPage(404, "Halaman tidak ditemukan.");
  }

  const headers = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    ETag: object.httpEtag,
  };

  if (isUnchanged(request, object.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  const init = {
    headers: {
      ...headers,
      "Content-Type": file.type,
      "Content-Encoding": SITE_ENCODING,
    },
    encodeBody: "manual",
  };

  return new Response(request.method === "HEAD" ? null : object.body, init);
};

export default {
  async fetch(request: Request, env: Env) {
    const build = env.SITE_BUILD;

    if (build === undefined) {
      return await handleRequest(request, {
        event: { locals: { corpus: env.CORPUS } },
      });
    }

    const release = await siteRelease(env, build);
    const isRead = request.method === "GET" || request.method === "HEAD";

    const file = isRead
      ? siteFileOf(new URL(request.url).pathname, build)
      : null;

    if (file !== null) {
      return await serveSiteFile(request, env, release, file);
    }

    return await handleRequest(request, {
      event: {
        locals: {
          corpus: env.CORPUS,
          activeCorpusRelease:
            release === null ? undefined : Promise.resolve(release),
        },
      },
    });
  },
};
