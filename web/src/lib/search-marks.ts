import { matchSegments } from "@ui-sdk/solid/text-match";

import { norm } from "./search-query.ts";

/** `text` split into plain and marked parts: marked where a word of it starts with a word of `query`, which is what makes a law match (`hasEveryWord`). */
export const markedParts = (text: string, query: string) => {
  const words = norm(query)
    .split(" ")
    .filter((word) => word !== "")
    .toSorted((a, b) => b.length - a.length);

  if (words.length === 0) {
    return [{ text, marked: false }];
  }

  const starts = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:${words.join("|")})`,
    "giu"
  );

  const ranges = [...text.matchAll(starts)].map(({ index, 0: found }) => ({
    start: index,
    end: index + found.length,
  }));

  return matchSegments(text, ranges).map((part) => ({
    text: part.text,
    marked: part.match,
  }));
};
