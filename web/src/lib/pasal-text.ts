const HEADING = /^Pasal\s+\S+\.\s*/u;
const AYAT = /(?:^|(?<=[.:;]\s))\((?<number>\d+)[a-z]?\)\s/gu;
const LAST_WORD = /\s+\S*$/u;

const SHORT_TEXT = 700;
const LONG_AYAT = 900;

/** The text of an index record without the "Pasal 7." it begins with. */
export const withoutPasalHeading = (content: string) =>
  content.replace(HEADING, "");

/** A pasal cut before each "(1)", "(2)" that opens an ayat. No word is changed; a reference to an
 * ayat in running text ("pada ayat (1)") opens none. */
export const ayatOf = (text: string) => {
  const starts = [...text.matchAll(AYAT)].map((match) => match.index);

  if (starts.length < 2) {
    return [text];
  }

  return [...new Set([0, ...starts])].map((start, index, all) =>
    text.slice(start, all[index + 1]).trim()
  );
};

export interface Quote {
  parts: string[];
  /** Part of the pasal is left out, which the page must say. */
  shortened: boolean;
}

/** What to quote of a pasal: all of a short one, else the ayat `score` rates highest, cut when it is itself long. */
export const quoteOf = (text: string, score: (part: string) => number) => {
  const parts = ayatOf(text);

  if (text.length <= SHORT_TEXT) {
    return { parts, shortened: false } satisfies Quote;
  }

  const [best] = parts
    .map((part) => ({ part, score: score(part) }))
    .toSorted((a, b) => b.score - a.score);

  if (best.part.length <= LONG_AYAT) {
    return { parts: [best.part], shortened: parts.length > 1 };
  }

  return {
    parts: [`${best.part.slice(0, LONG_AYAT).replace(LAST_WORD, "")} …`],
    shortened: true,
  };
};
