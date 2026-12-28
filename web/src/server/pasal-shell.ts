import { pasalAddress, pasalPageName } from "../lib/paths.ts";

/**
 * The one prerendered page every pasal's address is served from (decision 0093): it holds the
 * header, an empty page and the scripts, which read the address and draw the pasal it names. Any
 * pasal's address would do; the build renders this one.
 */
export const PASAL_SHELL = "/uud/1945/pasal/1/";

const TITLE = /<title(?<attributes>[^>]*)>[^<]*<\/title>/u;

type FetchAsset = (request: Request) => Promise<Response>;

const assetAt = async (fetchAsset: FetchAsset, url: URL, pathname: string) =>
  await fetchAsset(new Request(new URL(pathname, url)));

/**
 * The page at a pasal's address: the shell with that pasal's name as its title, so a shared link
 * says what it opens before any script runs. An address with no final slash is sent to the one with
 * it, as every other page's is: the shell links to the whole text by a relative address. 404 when the site has no such text; null for any other
 * address and where there is no shell.
 */
export const pasalPage = async (url: URL, fetchAsset: FetchAsset) => {
  const address = pasalAddress(url.pathname);

  if (address === undefined) {
    return null;
  }

  if (!url.pathname.endsWith("/")) {
    return Response.redirect(new URL(`${url.pathname}/`, url).href, 308);
  }

  const [shell, text] = await Promise.all([
    assetAt(fetchAsset, url, PASAL_SHELL),
    assetAt(fetchAsset, url, address.text),
  ]);

  if (!shell.ok) {
    return null;
  }

  const html = await shell.text();

  return new Response(
    html.replace(
      TITLE,
      `<title$<attributes>>${pasalPageName(address)} · Hukum Rapih</title>`
    ),
    {
      status: text.ok ? 200 : 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    }
  );
};
