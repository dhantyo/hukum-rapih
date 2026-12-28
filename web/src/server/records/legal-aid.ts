import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import { slug, telLink, webLink } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";

const provenance = {
  sourceUrl: webLink,
  retrieved: v.pipe(v.string(), v.isoDate()),
  retrievedLabel: v.string(),
};

const province = v.object({ slug, name: v.string(), count: v.number() });

const legalAidIndex = v.object({
  ...provenance,
  provinces: v.array(province),
});

const organisation = v.object({
  name: v.string(),
  address: v.string(),
  accreditation: v.string(),
  email: v.string(),
  phones: v.array(
    v.object({
      text: v.string(),
      href: v.nullable(telLink),
    })
  ),
});

const provinceLegalAid = v.object({
  ...provenance,
  name: v.string(),
  organisations: v.array(organisation),
});

export type LegalAidIndex = v.InferOutput<typeof legalAidIndex>;

export type LegalAidOrganisation = v.InferOutput<typeof organisation>;

/** The provinces of BPHN's list (decision 0106); a release made before it has none. */
export const readLegalAidIndex = async () => {
  const text = await readActiveReleaseText("bantuan-hukum/index.json");

  return text === null
    ? null
    : parseRecord(legalAidIndex, text, "legal aid index");
};

export const readProvinceLegalAid = async (provinceSlug: string) => {
  const text = await readActiveReleaseText(
    `bantuan-hukum/${provinceSlug}.json`
  );

  return text === null
    ? null
    : parseRecord(provinceLegalAid, text, `legal aid in ${provinceSlug}`);
};
