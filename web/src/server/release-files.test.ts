import { describe, expect, it } from "vitest";

import { releaseFileOf } from "./release-files.ts";

const RELEASE = "a".repeat(64);
const JSON_TYPE = "application/json; charset=utf-8";

describe("the corpus file of a release address", () => {
  it.each([
    [
      `/data/${RELEASE}/law-catalog.json`,
      { release: RELEASE, key: "law-catalog.json", type: JSON_TYPE },
    ],
    [
      `/data/${RELEASE}/collections/ite/comparisons/index.json`,
      {
        release: RELEASE,
        key: "collections/ite/comparisons/index.json",
        type: JSON_TYPE,
      },
    ],
    [
      `/search-index/${RELEASE}/pagefind.js`,
      {
        release: RELEASE,
        key: "pagefind/pagefind.js",
        type: "text/javascript; charset=utf-8",
      },
    ],
    [
      `/search-index/${RELEASE}/fragment/id_0a1b2c3.pf_fragment`,
      {
        release: RELEASE,
        key: "pagefind/fragment/id_0a1b2c3.pf_fragment",
        type: "application/octet-stream",
      },
    ],
  ])("maps %s into the release folder", (path, expected) => {
    expect(releaseFileOf(path)).toStrictEqual(expected);
  });

  it.each([
    "/uu/11/2020/",
    `/data/${RELEASE}/listings/overview.json`,
    `/search-index/${RELEASE}/../../active-release`,
  ])("leaves %s alone", (path) => {
    expect(releaseFileOf(path)).toBeNull();
  });
});
