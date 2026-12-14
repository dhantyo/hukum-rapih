import { prerendered } from "@solidjs/prerender";
import * as v from "valibot";

import { readLampiran } from "../server/records/lampiran.ts";
import type { LawRecord } from "../server/records/law.ts";
import { readLaw } from "../server/records/law.ts";
import {
  readLawOverview,
  readYearListing,
} from "../server/records/listings.ts";
import { lampiranNumber, lawPath, year } from "./schemas.ts";
import { outlineOf } from "./text-outline.ts";
import type { TextOutline } from "./text-outline.ts";

export const getLawOverview = prerendered(async () => {
  "use server";

  return await readLawOverview();
});

export const getLawYear = prerendered(async (lawYear: string) => {
  "use server";

  return v.is(year, lawYear) ? await readYearListing(lawYear) : null;
});

/** A law's page without its text and notes, which ship as the markup of `getLawTextView`. */
export type OutlinedLaw = Omit<LawRecord, "text" | "notes"> & {
  text: TextOutline | null;
};

export const getLaw = prerendered(async (path: string) => {
  "use server";

  const law = v.is(lawPath, path) ? await readLaw(path) : null;

  if (law === null) {
    return null;
  }

  const { notes: _notes, text, ...page } = law;

  return {
    ...page,
    text: text === null ? null : outlineOf(text),
  } satisfies OutlinedLaw;
});

/** A law's text and notes, for a comparison placed in it. */
export const getLawText = prerendered(async (path: string) => {
  "use server";

  const law = v.is(lawPath, path) ? await readLaw(path) : null;

  return law?.text ? { text: law.text, notes: law.notes } : null;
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
