import type { LawFirm } from "../server/records/law-firms.ts";
import type { LawFirmsSearch } from "./schemas.ts";

/** The firms that take up the topic and have an office in the province, each with only its offices there. An empty filter keeps all. */
export const matchingFirms = (
  firms: readonly LawFirm[],
  { topik, provinsi }: LawFirmsSearch
) =>
  firms.flatMap((firm) => {
    const takesUp =
      topik === "" || firm.topics.some(({ topic }) => topic === topik);

    const offices = firm.offices.filter(
      ({ provinceSlug }) => provinsi === "" || provinceSlug === provinsi
    );

    return takesUp && offices.length > 0 ? [{ ...firm, offices }] : [];
  });
