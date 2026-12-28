const NEXT_AYAT = /(?<=[.;:]) (?=\(\d+[a-z]?\) )/gu;

const NEXT_POINT =
  /(?<=[;:]|; (?:dan|atau|dan\/atau)) (?=(?:[a-z]|\d{1,2})\. )/gu;

/** A pasal's running text with each ayat and point on a line of its own. Only spaces become line breaks; a number inside a sentence ("ayat (1) huruf a") stays where it is. */
export const pasalLines = (text: string) =>
  text.replaceAll(NEXT_AYAT, "\n").replaceAll(NEXT_POINT, "\n");
