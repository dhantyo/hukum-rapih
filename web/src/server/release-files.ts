import * as v from "valibot";

import {
  catalogFilePath,
  comparisonFilePath,
  searchIndexFilePath,
} from "../lib/schemas.ts";

const JSON_TYPE = "application/json; charset=utf-8";

const SEARCH_INDEX_TYPES = new Map([
  ["js", "text/javascript; charset=utf-8"],
  ["json", JSON_TYPE],
  ["css", "text/css; charset=utf-8"],
]);

/**
 * The release, corpus key and content type of a release file the browser reads itself, or null:
 * a comparison file, the law catalog (`/data/<release>/…`) or a Pagefind file
 * (`/search-index/<release>/…`, stored under `pagefind/`).
 */
export const releaseFileOf = (pathname: string) => {
  const [release = "", ...parts] = pathname.split("/").slice(2);
  const name = parts.join("/");

  if (v.is(comparisonFilePath, pathname) || v.is(catalogFilePath, pathname)) {
    return { release, key: name, type: JSON_TYPE };
  }

  if (v.is(searchIndexFilePath, pathname)) {
    const extension = name.slice(name.lastIndexOf(".") + 1);

    return {
      release,
      key: `pagefind/${name}`,
      type: SEARCH_INDEX_TYPES.get(extension) ?? "application/octet-stream",
    };
  }

  return null;
};
