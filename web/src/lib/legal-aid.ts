import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import {
  readLegalAidIndex,
  readProvinceLegalAid,
} from "../server/records/legal-aid.ts";
import { slug } from "./schemas.ts";

export const getLegalAidIndex = prerendered(async () => {
  "use server";

  return await readLegalAidIndex();
});

export const getProvinceLegalAid = prerendered(async (provinceSlug: string) => {
  "use server";

  return v.is(slug, provinceSlug)
    ? await readProvinceLegalAid(provinceSlug)
    : null;
});
