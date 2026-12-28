import type { LegalAidOrganisation } from "../server/records/legal-aid.ts";

const SPACES = /\s+/u;

/** The organisations whose name and address hold every typed word, in the list's own order. */
export const matchingOrganisations = (
  organisations: readonly LegalAidOrganisation[],
  typed: string
) => {
  const words = typed.toLowerCase().trim().split(SPACES);

  return organisations.filter(({ name, address }) => {
    const text = `${name} ${address}`.toLowerCase();

    return words.every((word) => text.includes(word));
  });
};
