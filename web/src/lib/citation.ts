import { createContext } from "solid-js";

import { tanggal } from "./labels.ts";

/** What a page's text is, for citing a pasal of it: the law it comes from and, for a merged text, the date it stands at. */
export interface CitationSource {
  cite: string;
  asOf: string | null;
}

export const CitationContext = createContext<CitationSource | null>(null);

const joined = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} dan ${names.at(-1) ?? ""}`;

/**
 * How to cite a pasal: "Pasal 27 UU 11/2008" for a law's own text; for a merged text, the laws that
 * changed this pasal and the date the text stands at ("Pasal 27 UU 11/2008 sebagaimana diubah
 * UU 19/2016, teks per 2 Januari 2024").
 */
export const pasalCitation = (
  pasal: string,
  source: CitationSource,
  changedBy: string[]
) => {
  const base = `Pasal ${pasal} ${source.cite}`;

  if (source.asOf === null) {
    return base;
  }

  const changes =
    changedBy.length === 0
      ? ""
      : ` sebagaimana diubah ${joined([...new Set(changedBy)])}`;

  return `${base}${changes}, teks per ${tanggal(source.asOf)}`;
};
