/**
 * The asset files the site's own Worker does not hold (decision 0076). The free plan lets a Worker
 * version hold a fixed number of asset files; the pages stay with the site's Worker, and the
 * files only a browser asks for after the first page (baked server-function answers, the search
 * indexes) are spread over a few assets-only Workers, picked by a hash of the address so the split
 * at deploy and the lookup at request agree without a list.
 */
export const OVERFLOW_FOLDERS = [
  "/_static/",
  "/search-index/",
  "/ask-index/",
] as const;

/** How many overflow Workers there are: one `wrangler.jsonc` env and one binding each. */
export const OVERFLOW_SHARDS = 3;

const FNV_OFFSET = 0x81_1c_9d_c5;
const FNV_PRIME = 0x01_00_01_93;

const fnv1a = (text: string) => {
  let hash = FNV_OFFSET;

  for (let index = 0; index < text.length; index += 1) {
    // oxlint-disable-next-line no-bitwise -- FNV-1a is defined on bits.
    hash = Math.imul(hash ^ (text.codePointAt(index) ?? 0), FNV_PRIME) >>> 0;
  }

  return hash;
};

/** The overflow Worker that holds `pathname`, or `undefined` for an address the site keeps. */
export const overflowShard = (pathname: string) =>
  OVERFLOW_FOLDERS.some((folder) => pathname.startsWith(folder))
    ? fnv1a(pathname) % OVERFLOW_SHARDS
    : undefined;
