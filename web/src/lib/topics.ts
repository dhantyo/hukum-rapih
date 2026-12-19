import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { readTopic, readTopicIndex } from "../server/records/topik.ts";
import { slug } from "./schemas.ts";

export const listTopics = prerendered(async () => {
  "use server";

  return await readTopicIndex();
});

export const getTopic = prerendered(async (topicSlug: string) => {
  "use server";

  return v.is(slug, topicSlug) ? await readTopic(topicSlug) : null;
});
