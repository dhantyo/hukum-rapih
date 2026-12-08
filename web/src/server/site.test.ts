import { describe, expect, it } from "vitest";

import { siteFileOf } from "./site.ts";

const BUILD = "1f7cf25e7850638d5e80bcf795d6a56ffb5913e7";

describe("the stored site file of an address", () => {
  it("finds a rendered page under the build's folder", () => {
    expect(siteFileOf("/uu/11/2020/", BUILD)).toStrictEqual({
      key: `site/${BUILD}/uu/11/2020/index.html`,
      type: "text/html; charset=utf-8",
    });
    expect(siteFileOf("/", BUILD)?.key).toBe(`site/${BUILD}/index.html`);
  });

  it("finds a baked result of its own build", () => {
    expect(siteFileOf(`/_static/${BUILD}/abc.txt`, BUILD)?.key).toBe(
      `site/${BUILD}/_static/${BUILD}/abc.txt`
    );
  });

  it.each([
    "/cari/hasil/",
    "/uu/11/2020",
    "/uu/11/2020/index.html",
    "/_server",
    `/data/${"a".repeat(64)}/law-catalog.json`,
    "/_static/0000000000000000000000000000000000000000/abc.txt",
    `/_static/${BUILD}/../../builds/x`,
  ])("leaves %s to the app", (path) => {
    expect(siteFileOf(path, BUILD)).toBeNull();
  });
});
