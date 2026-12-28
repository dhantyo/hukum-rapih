import type { VersionStripView } from "./document-view.ts";
import { afterLabel } from "./labels.ts";
import { draftUrl, lawAddress } from "./paths.ts";
import { isPresent } from "./text.ts";

/** What a copied pasal says it is from, and the address of the text being read. */
export interface Citation {
  name: string;
  href: string;
}

/**
 * The citation of a law's text as `strip` says it is being read. The newest text is cited by the
 * law's name alone; the original of an amended law and an older merged text say which they are, so
 * a copied pasal is not taken for the current one.
 */
export const lawCitation = (
  cite: string,
  path: string,
  strip: VersionStripView | undefined
) => {
  const { versions = [], base = path, merged = false } = strip ?? {};
  const own = { name: cite, href: path } satisfies Citation;

  if (!merged || path !== base) {
    return own;
  }

  const here = versions.find((point) => point.here);

  const newest = versions.findLast(
    (point) => !point.missing && isPresent(point.href)
  );

  if (here === undefined || !isPresent(here.href) || here === newest) {
    return own;
  }

  const version =
    here === versions[0] ? "teks asli" : `teks ${afterLabel(here.label)}`;

  return {
    name: `${cite} (${version})`,
    href: lawAddress(here.href, base, true),
  } satisfies Citation;
};

/** The citation of one document of a bill: its own address, since the bill's address moves on to the next document. */
export const draftCitation = (
  bill: string,
  version: string,
  slug: string,
  id: string
) =>
  ({
    name: `${bill}, ${version}`,
    href: draftUrl(slug, id),
  }) satisfies Citation;

/** The text a pasal's "Salin" button copies: the citation, then a link that opens at the pasal. */
export const pasalCitation = (
  pasal: { num: string; anchor: string },
  { name, href }: Citation,
  origin: string
) => ({
  title: `Pasal ${pasal.num} ${name}`,
  link: `${origin}${href}#${pasal.anchor}`,
});
