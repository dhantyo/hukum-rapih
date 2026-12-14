import type { StartMiddleware } from "@solidjs/vite-plugin";
import * as v from "valibot";

import { picturePath } from "../../lib/schemas.ts";
import { readPicture } from "../corpus.ts";
import { isUnchanged } from "./release-data.ts";

const PREFIX = "/gambar/";
const A_DAY = "public, max-age=86400";

/**
 * The kept pictures of a Lampiran (decision 0024), straight from the corpus bucket to the
 * browser. A picture cut again keeps its address, so it is cached for a day, not for good.
 */
export const pictures: StartMiddleware = async (event, proceed) => {
  const { request } = event;
  const { pathname } = new URL(request.url);

  if (!v.is(picturePath, pathname)) {
    return await proceed();
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const file = await readPicture(pathname.slice(PREFIX.length));

  if (file === null) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const headers = { "Cache-Control": A_DAY, ETag: file.httpEtag };

  if (isUnchanged(request, file.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(request.method === "HEAD" ? null : file.body, {
    headers: { ...headers, "Content-Type": "image/webp" },
  });
};
