import { describe, expect, it } from "vitest";

import { PASAL_SHELL, pasalPage } from "./pasal-shell.ts";

const pages = new Map([
  [PASAL_SHELL, '<title data-m="1">Pasal 1 UUD 1945</title><main></main>'],
  ["/uu/4/2009/", "the law"],
  ["/uu/4/2009/asli/", "its original text"],
]);

const fetchAsset = async (request: Request) => {
  const body = pages.get(new URL(request.url).pathname);

  return await Promise.resolve(
    body === undefined
      ? new Response(null, { status: 404 })
      : new Response(body)
  );
};

const open = async (pathname: string) =>
  await pasalPage(new URL(pathname, "https://example.test"), fetchAsset);

describe("the page served at a pasal's address", () => {
  it.each([
    ["/uu/4/2009/pasal/45a/", "Pasal 45A UU 4/2009 · Hukum Rapih"],
    ["/uu/4/2009/asli/pasal/27/", "Pasal 27 UU 4/2009 · Hukum Rapih"],
    ["/uu/4/2009/pasal/chp_II__art_2_2/", "UU 4/2009 · Hukum Rapih"],
  ])("is the shell, titled by the address: %s", async (pathname, title) => {
    const page = await open(pathname);

    expect(page?.status).toBe(200);
    await expect(page?.text()).resolves.toBe(
      `<title data-m="1">${title}</title><main></main>`
    );
  });

  it("sends an address with no final slash to the one with it", async () => {
    const page = await open("/uu/4/2009/pasal/27");

    expect(page?.status).toBe(308);
    expect(page?.headers.get("Location")).toBe(
      "https://example.test/uu/4/2009/pasal/27/"
    );
  });

  it("is a 404 for a law the site does not have", async () => {
    const page = await open("/uu/999/2009/pasal/1/");

    expect(page?.status).toBe(404);
  });

  it.each(["/uu/4/2009/", "/uu/4/2009/pasal/", "/ruu/a/pasal/1/"])(
    "leaves any other address alone: %s",
    async (pathname) => {
      await expect(open(pathname)).resolves.toBeNull();
    }
  );
});
