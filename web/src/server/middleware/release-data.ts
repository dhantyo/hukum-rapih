import type { StartMiddleware } from "@solidjs/vite-plugin";

import { readReleaseObject } from "../corpus.ts";
import { releaseFileOf } from "../release-files.ts";

const IMMUTABLE = "public, max-age=31536000, immutable";

const isUnchanged = (request: Request, etag: string) =>
  request.headers
    .get("If-None-Match")
    ?.split(",")
    .some((candidate) => candidate.trim() === etag) === true;

/**
 * The files of a release the browser reads itself, straight from the corpus: the comparison
 * files (the rows of a comparison), the law catalog and the Pagefind index (search). The address
 * names the release, so a file never changes and is cached for good; the bytes are passed on as a
 * stream and never parsed.
 */
export const releaseData: StartMiddleware = async (event, proceed) => {
  const { request } = event;
  const { pathname } = new URL(request.url);

  const wanted = releaseFileOf(pathname);

  if (wanted === null) {
    return await proceed();
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const file = await readReleaseObject(wanted.release, wanted.key);

  if (file === null) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const headers = {
    "Cache-Control": IMMUTABLE,
    ETag: file.httpEtag,
  };

  if (isUnchanged(request, file.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(request.method === "HEAD" ? null : file.body, {
    headers: { ...headers, "Content-Type": wanted.type },
  });
};
