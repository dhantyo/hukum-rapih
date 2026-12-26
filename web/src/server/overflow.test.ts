import { describe, expect, it } from "vitest";

import { OVERFLOW_SHARDS, overflowShard } from "./overflow.ts";

describe(overflowShard, () => {
  it.each([
    "/uu/1/1945/",
    "/assets/index-abc.js",
    "/search-index",
    "/_headers",
  ])("leaves %s with the site", (pathname) => {
    expect(overflowShard(pathname)).toBeUndefined();
  });

  it("spreads the baked answers and the search indexes over every overflow Worker", () => {
    const shards = new Set(
      Array.from({ length: 30 }, (_, index) => [
        overflowShard(`/_static/b/getLaw-1.${index}.txt`),
        overflowShard(`/search-index/r/fragment/${index}.pf_fragment`),
        overflowShard(`/ask-index/r/fragment/${index}.pf_fragment`),
      ]).flat()
    );

    expect([...shards].toSorted((a, b) => (a ?? 0) - (b ?? 0))).toStrictEqual(
      Array.from({ length: OVERFLOW_SHARDS }, (_, shard) => shard)
    );
  });
});
