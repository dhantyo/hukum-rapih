import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import { slug } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";
import { lawRow } from "./listings.ts";

const sitePath = v.pipe(v.string(), v.startsWith("/"));

const link = v.object({ name: v.string(), href: sitePath });

const topicEntry = v.object({ ...link.entries, count: v.number() });

const topicIndex = v.object({ topics: v.array(topicEntry) });

const topic = v.object({
  slug,
  name: v.string(),
  fromBpk: v.boolean(),
  path: v.array(link),
  children: v.array(topicEntry),
  laws: v.array(lawRow),
});

/** A tag under a topic: a narrower topic, or a law's own tag, which links the law's page. */
export type TopicEntry = v.InferOutput<typeof topicEntry>;

export type TopicRecord = v.InferOutput<typeof topic>;

/** The top topics (decision 0064); a release made before topics has none. */
export const readTopicIndex = async () => {
  const text = await readActiveReleaseText("topik/index.json");

  return text === null
    ? { topics: [] }
    : parseRecord(topicIndex, text, "topic index");
};

export const readTopic = async (topicSlug: string) => {
  const text = await readActiveReleaseText(`topik/${topicSlug}.json`);

  return text === null ? null : parseRecord(topic, text, `topic ${topicSlug}`);
};
