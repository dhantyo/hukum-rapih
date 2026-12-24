import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { LawRows } from "../components/law-rows.tsx";
import { readTopic } from "../server/records/topik.ts";
import { slug } from "./schemas.ts";

/**
 * Every law of a topic as a server component: the browser gets the rows' markup, never their data
 * or code (decision 0081). The largest topic lists 442 laws.
 */
export const getTopicLawsView = prerendered(async (topicSlug: string) => {
  "use server";

  const record = v.is(slug, topicSlug) ? await readTopic(topicSlug) : null;

  return () => record && <LawRows laws={record.laws} />;
});
