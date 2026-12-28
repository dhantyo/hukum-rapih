import { leadingInteger } from "./regulations.ts";
import type { RegulationItem } from "./regulations.ts";
import type { RegulationsSearch } from "./schemas.ts";
import { isCited, norm, parseCite } from "./search-query.ts";

const DIGITS = /^\d+$/u;

const startsAnyOf = (parts: readonly string[], word: string) =>
  parts.some((part) => part.startsWith(word));

const hasNumber = (item: RegulationItem, word: string) =>
  DIGITS.test(word)
    ? leadingInteger(item.number) === Number(word) || item.year === Number(word)
    : startsAnyOf(norm(item.cite).split(" "), word);

const matchesNumber = (query: string) => {
  const cite = parseCite(query);
  const words = norm(query).split(" ");

  return (item: RegulationItem) =>
    cite === undefined
      ? words.every((word) => hasNumber(item, word))
      : isCited(item.cite, cite);
};

const matchesTitle = (query: string) => {
  const words = norm(query).split(" ");

  return (item: RegulationItem) => {
    const parts = norm(`${item.short ?? ""} ${item.title}`).split(" ");

    return words.every((word) => startsAnyOf(parts, word));
  };
};

/**
 * The items whose number column has `nomor` and whose title column has `judul`, in the order given.
 * A bare number is a whole number or a year, so "27" leaves out 270; "UU 27" and "27/2026" work as
 * printed, and so does any citation the search reads. In a title each word may be the start of one.
 */
export const matchColumns = (
  items: readonly RegulationItem[],
  { nomor, judul }: Pick<RegulationsSearch, "nomor" | "judul">
) => {
  const byNumber =
    norm(nomor) === "" ? items : items.filter(matchesNumber(nomor));

  return norm(judul) === "" ? byNumber : byNumber.filter(matchesTitle(judul));
};
