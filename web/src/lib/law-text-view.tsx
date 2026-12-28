import { prerendered } from "@solidjs/prerender";

import { LawBody } from "../components/law-body.tsx";
import { getLawText } from "./laws.ts";

/** The text of the law at `path` as a server component: the browser gets its markup, never its
 * data or code. Reading it through `getLawText` bakes that call too, for a comparison to read. */
export const getLawTextView = prerendered(async (path: string) => {
  "use server";

  const law = await getLawText(path);

  return () => law && <LawBody text={law.text} notes={law.notes} paged />;
});
