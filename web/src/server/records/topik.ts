import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import { lawPath, mkRuling, slug } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";
import { lawRow } from "./listings.ts";

const sitePath = v.pipe(v.string(), v.startsWith("/"));

const link = v.object({ name: v.string(), href: sitePath });

const topicEntry = v.object({ ...link.entries, count: v.number() });

const everydayEntry = v.object({
  ...topicEntry.entries,
  aliases: v.array(v.string()),
});

const topicIndex = v.object({
  everyday: v.optional(v.array(everydayEntry), []),
  topics: v.array(topicEntry),
});

const isoDate = v.pipe(v.string(), v.isoDate());

const point = v.object({
  u: lawPath,
  cite: v.string(),
  date: isoDate,
  dateLabel: v.string(),
});

const revision = v.object({
  ...point.entries,
  kind: v.picklist(["perubahan", "perppu", "sebagian"]),
  enacted: v.nullable(point),
});

const lineageEntry = v.object({
  ...point.entries,
  title: v.string(),
  level: v.optional(v.picklist(["a", "b", "c", "d", "e", "f", "g"]), "c"),
  lane: v.pipe(v.number(), v.integer(), v.minValue(0)),
  inForce: v.boolean(),
  inTopic: v.optional(v.boolean(), true),
  replaces: v.array(lawPath),
  enactedAs: v.nullable(point),
  end: v.nullable(point),
  struck: v.optional(v.nullable(mkRuling), null),
  revived: v.optional(
    v.nullable(v.object({ by: point, ruling: mkRuling })),
    null
  ),
  revisions: v.array(revision),
});

const topic = v.object({
  slug,
  name: v.string(),
  fromBpk: v.boolean(),
  path: v.array(link),
  children: v.array(topicEntry),
  subjects: v.optional(v.array(topicEntry), []),
  timeline: v.optional(v.array(lineageEntry), []),
  laws: v.array(lawRow),
});

/** A tag under a topic: a narrower topic, or a law's own tag, which links the law's page. */
export type TopicEntry = v.InferOutput<typeof topicEntry>;

/** An everyday topic (decision 0106): a few laws chosen by hand, and other words that find it. */
export type EverydayEntry = v.InferOutput<typeof everydayEntry>;

export type TopicIndex = v.InferOutput<typeof topicIndex>;

export type TopicRecord = v.InferOutput<typeof topic>;

/** A law on a topic's timeline (decision 0065), with its lane and the changes to its text. */
export type LineageEntry = v.InferOutput<typeof lineageEntry>;

export type LineagePoint = v.InferOutput<typeof point>;

export type LineageRevision = v.InferOutput<typeof revision>;

/** An MK ruling that the whole of a law does not bind (decision 0068). */
export type LineageRuling = v.InferOutput<typeof mkRuling>;

/** The top topics (decision 0064) and the everyday ones (decision 0106); a release made before either has none of them. */
export const readTopicIndex = async () => {
  const text = await readActiveReleaseText("topik/index.json");

  return text === null
    ? { everyday: [], topics: [] }
    : parseRecord(topicIndex, text, "topic index");
};

export const readTopic = async (topicSlug: string) => {
  const text = await readActiveReleaseText(`topik/${topicSlug}.json`);

  return text === null ? null : parseRecord(topic, text, `topic ${topicSlug}`);
};
