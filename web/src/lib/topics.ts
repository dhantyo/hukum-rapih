import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { readTopic, readTopicIndex } from "../server/records/topik.ts";
import { slug } from "./schemas.ts";

export const listTopics = prerendered(async () => {
  "use server";

  return await readTopicIndex();
});

/** A topic's record with the number of its laws, not the laws: they ship as markup (`getTopicLawsView`). */
export const getTopic = prerendered(async (topicSlug: string) => {
  "use server";

  const record = v.is(slug, topicSlug) ? await readTopic(topicSlug) : null;

  if (record === null) {
    return null;
  }

  const { laws, ...rest } = record;

  return { ...rest, lawCount: laws.length };
});
