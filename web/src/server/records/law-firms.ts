import * as v from "valibot";

import { lawyerTopic } from "../../lib/lawyer-topics.ts";
import { parseRecord } from "../../lib/parse-record.ts";
import { slug, telLink, webLink } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";

const office = v.object({
  city: v.string(),
  province: v.string(),
  provinceSlug: slug,
  address: v.nullable(v.string()),
  phones: v.array(v.object({ text: v.string(), href: v.nullable(telLink) })),
  whatsapp: v.nullable(v.object({ text: v.string(), href: webLink })),
  email: v.nullable(v.string()),
});

const firm = v.object({
  name: v.string(),
  website: webLink,
  checkedLabel: v.string(),
  practiceAreas: v.array(v.string()),
  topics: v.array(v.object({ topic: lawyerTopic, area: v.string() })),
  offices: v.array(office),
});

const lawFirms = v.object({
  provinces: v.array(v.object({ slug, name: v.string() })),
  firms: v.array(firm),
});

export type LawFirms = v.InferOutput<typeof lawFirms>;

export type LawFirm = v.InferOutput<typeof firm>;

export type LawFirmOffice = v.InferOutput<typeof office>;

/** The law firms (decision 0107); a release made before them has none. */
export const readLawFirms = async () => {
  const text = await readActiveReleaseText("kantor-hukum/index.json");

  return text === null ? null : parseRecord(lawFirms, text, "law firms");
};
