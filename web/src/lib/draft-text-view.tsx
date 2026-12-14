import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { LawBody } from "../components/law-body.tsx";
import { readDraftText } from "../server/records/draft.ts";
import { draftDocumentId, slug } from "./schemas.ts";

/** The text of the draft document `(billSlug, id)` as a server component: the browser gets its
 * markup, never its data or code. */
export const getDraftTextView = prerendered(
  async (billSlug: string, id: string) => {
    "use server";

    const record =
      v.is(slug, billSlug) && v.is(draftDocumentId, id)
        ? await readDraftText(billSlug, id)
        : null;

    return () => record && <LawBody text={record.text} />;
  }
);
