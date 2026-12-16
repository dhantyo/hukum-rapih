import { createMemo } from "solid-js";

import { readSpanText } from "./compare-span.ts";
import type { SpanTextInput, SpanTextReaders } from "./compare-span.ts";
import { collectionTextQuery, lawTextQuery } from "./queries.ts";

const readers: SpanTextReaders = {
  collectionText: collectionTextQuery,
  lawText: lawTextQuery,
};

/**
 * The text that holds the pasal a comparison leaves unchanged: the page's own or another
 * collection version's text, or the first version's own law, read once per version on demand.
 * Undefined when there is no comparison or its columns have no text to read.
 */
export const useSpanText = (input: () => SpanTextInput) =>
  createMemo(async () => await readSpanText(input(), readers));
