import { prerendered } from "@solidjs/prerender";

import { LawBody } from "../components/law-body.tsx";
import { getCollectionText } from "./collections.ts";

/** The text of a merged collection version as a server component: the browser gets its markup,
 * never its data or code. Reading it through `getCollectionText` bakes that call too, for
 * unchanged pasal in a comparison. */
export const getCollectionTextView = prerendered(
  async (collectionSlug: string, version = "latest") => {
    "use server";

    const full = await getCollectionText(collectionSlug, version);

    return () =>
      full && (
        <LawBody law={full.law} text={full.text} notes={full.notes} paged />
      );
  }
);
