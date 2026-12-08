import * as v from "valibot";

import { staticPagePath } from "../lib/schemas.ts";

/** How every stored site file is compressed: once at build, passed on as stored. */
export const SITE_ENCODING = "br";

/** The R2 key of the pointer a Worker of `build` reads to find its release (decision 0031). */
export const siteReleaseKey = (build: string) => `builds/${build}/release`;

/**
 * The key of a stored site file under its release folder, and its content type, or null when the
 * render did not store the address: a page (`<path>index.html`) or one of `build`'s own baked
 * server-function results (`_static/<build>/…`).
 */
export const siteFileOf = (pathname: string, build: string) => {
  if (pathname.startsWith(`/_static/${build}/`) && !pathname.includes("..")) {
    return {
      key: `site/${build}${pathname}`,
      type: "text/plain; charset=utf-8",
    };
  }

  if (v.is(staticPagePath, pathname)) {
    return {
      key: `site/${build}${pathname}index.html`,
      type: "text/html; charset=utf-8",
    };
  }

  return null;
};
