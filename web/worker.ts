import type { CorpusBucket } from "./src/server/corpus.ts";
import { releaseFileOf } from "./src/server/release-files.ts";
import {
  SITE_ENCODING,
  siteFileOf,
  siteReleaseKey,
} from "./src/server/site.ts";

interface Env {
  CORPUS: CorpusBucket;
  SITE_BUILD: string;
}

interface StoredFile {
  key: string;
  type: string;
  cacheControl: string;
  encoding?: string;
}

const POINTER_TTL_MS = 60_000;
const IMMUTABLE = "public, max-age=31536000, immutable";
const REVALIDATE = "public, max-age=0, must-revalidate";

let pointer: { release: Promise<string | null>; readAt: number } | undefined;

const readPointer = async (env: Env) => {
  const object = await env.CORPUS.get(siteReleaseKey(env.SITE_BUILD));

  if (object === null) {
    return null;
  }

  const text = await object.text();

  return text.trim();
};

const siteRelease = async (env: Env) => {
  const now = Date.now();

  if (pointer === undefined || now - pointer.readAt > POINTER_TTL_MS) {
    const release = readPointer(env);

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

const serveStored = async (request: Request, env: Env, file: StoredFile) => {
  const object = await env.CORPUS.get(file.key);

  if (object === null) {
    return plainPage(404, "Halaman tidak ditemukan.");
  }

  const headers = { "Cache-Control": file.cacheControl, ETag: object.httpEtag };

  if (isUnchanged(request, object.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  const responseHeaders = new Headers({
    ...headers,
    "Content-Type": file.type,
  });

  if (file.encoding !== undefined) {
    responseHeaders.set("Content-Encoding", file.encoding);
  }

  const init = {
    headers: responseHeaders,
    encodeBody: file.encoding === undefined ? "automatic" : "manual",
  };

  return new Response(request.method === "HEAD" ? null : object.body, init);
};

const storedFileOf = async (pathname: string, env: Env) => {
  const releaseFile = releaseFileOf(pathname);

  if (releaseFile !== null) {
    return {
      key: `releases/${releaseFile.release}/${releaseFile.key}`,
      type: releaseFile.type,
      cacheControl: IMMUTABLE,
    };
  }

  const siteFile = siteFileOf(pathname, env.SITE_BUILD);

  if (siteFile === null) {
    return null;
  }

  const release = await siteRelease(env);

  return release === null
    ? "unavailable"
    : {
        key: `releases/${release}/${siteFile.key}`,
        type: siteFile.type,
        cacheControl: REVALIDATE,
        encoding: SITE_ENCODING,
      };
};

const renderInApp = async (request: Request, env: Env) => {
  const [{ handleRequest }, release] = await Promise.all([
    import("./dist/server/server.js"),
    siteRelease(env),
  ]);

  return await handleRequest(request, {
    event: {
      locals: {
        corpus: env.CORPUS,
        activeCorpusRelease:
          release === null ? undefined : Promise.resolve(release),
      },
    },
  });
};

export default {
  async fetch(request: Request, env: Env) {
    const isRead = request.method === "GET" || request.method === "HEAD";

    const file = isRead
      ? await storedFileOf(new URL(request.url).pathname, env)
      : null;

    if (file === "unavailable") {
      return plainPage(
        503,
        "Situs sedang diperbarui. Coba lagi sebentar lagi."
      );
    }

    if (file !== null) {
      return await serveStored(request, env, file);
    }

    return await renderInApp(request, env);
  },
};
