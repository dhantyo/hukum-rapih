import { JENIS } from "./labels.ts";
import { SITE_JENIS } from "./schemas.ts";

const ACCENTS = /[\u0300-\u036F]/gu;
const NOT_WORD = /[^a-z0-9/ ]+/gu;
const SPACES = /\s+/gu;

const PASAL_FIRST =
  /^(?:pasal|ps)\s+(?<num>\d+[a-z]?)\s+(?:ayat\s+\d+[a-z]?\s+)?(?:huruf\s+[a-z]\s+)?(?<rest>.+)$/u;

const PASAL_LAST = /^(?<rest>.+?)\s+(?:pasal|ps)\s+(?<num>\d+[a-z]?)$/u;

/** lower case, no punctuation except "/", single spaces */
export const norm = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replaceAll(ACCENTS, "")
    .replaceAll(NOT_WORD, " ")
    .replaceAll(SPACES, " ")
    .trim();

// WARNING: longest first, so "peraturan pemerintah pengganti undang undang" is tried before shorter words.
const JENIS_WORDS = new Map(
  SITE_JENIS.flatMap((jenis) => [
    [JENIS[jenis].cite.toLowerCase(), jenis] as const,
    [norm(JENIS[jenis].label), jenis] as const,
  ]).toSorted(([a], [b]) => b.length - a.length)
);

const CITE = new RegExp(
  String.raw`^(?:(?<jenis>${[...JENIS_WORDS.keys()].join("|")})\s+)?(?:(?:no|nomor)\s+)?(?<number>\w+)\s*(?:\/|\s+tahun\s+|\s+)(?<year>\d{4})(?:\s+tentang\s.+)?$`,
  "u"
);

/** "perppu 2/2022", "uu no 4 tahun 2009" (with or without "tentang ..." after it), "4 2009" -> { citation: "4/2009", jenis: "uu" }; the jenis is undefined when the query names none, since a number and year are the same for a UU and a Perppu. */
export const parseCite = (query: string) => {
  const found = CITE.exec(norm(query))?.groups;

  return found === undefined
    ? undefined
    : {
        citation: `${found.number}/${found.year}`,
        jenis:
          found.jenis === undefined ? undefined : JENIS_WORDS.get(found.jenis),
      };
};

/** "uu 4/2009", "uu no 4 tahun 2009", "4 2009" -> "4/2009" */
export const citeOf = (query: string) => parseCite(query)?.citation;

/** Whether `cite` ("UU 4/2009") is the law a parsed query names. */
export const isCited = (
  cite: string,
  { citation, jenis }: NonNullable<ReturnType<typeof parseCite>>
) => {
  const own = cite.toLowerCase();

  return (
    own.endsWith(` ${citation}`) &&
    (jenis === undefined ||
      own.startsWith(`${JENIS[jenis].cite.toLowerCase()} `))
  );
};

/** "pasal 27 ite", "pasal 27 ayat 3 ite", "ite pasal 27", "pasal 5 uu 4/2009" -> { num: "27", rest: "ite" } */
export const pasalOf = (query: string) => {
  const found =
    PASAL_FIRST.exec(norm(query))?.groups ??
    PASAL_LAST.exec(norm(query))?.groups;

  return found === undefined ? undefined : { num: found.num, rest: found.rest };
};
