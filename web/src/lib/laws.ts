import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { readLampiran } from "../server/records/lampiran.ts";
import { readLaw } from "../server/records/law.ts";
import {
  readLawOverview,
  readYearListing,
} from "../server/records/listings.ts";
import { lampiranNumber, lawPath, year } from "./schemas.ts";

export const getLawOverview = prerendered(async () => {
  "use server";

  return await readLawOverview();
});

export const getLawYear = prerendered(async (lawYear: string) => {
  "use server";

  return v.is(year, lawYear) ? await readYearListing(lawYear) : null;
});

export const getLaw = prerendered(async (path: string) => {
  "use server";

  return v.is(lawPath, path) ? await readLaw(path) : null;
});

export const getLampiran = prerendered(
  async (path: string, number: string, page: string) => {
    "use server";

    return v.is(lawPath, path) &&
      v.is(lampiranNumber, number) &&
      v.is(lampiranNumber, page)
      ? await readLampiran(path, number, page)
      : null;
  }
);
