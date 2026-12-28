import { prerendered } from "@solidjs/prerender";

import { readLawFirms } from "../server/records/law-firms.ts";

export const getLawFirms = prerendered(async () => {
  "use server";

  return await readLawFirms();
});
