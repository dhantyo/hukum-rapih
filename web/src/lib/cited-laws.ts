import { JENIS } from "./labels.ts";
import { lawUrl } from "./paths.ts";
import { NUMBERLESS_JENIS, SITE_JENIS } from "./schemas.ts";

const JENIS_BY_NAME = new Map<string, string>(
  SITE_JENIS.flatMap((jenis) => [
    [JENIS[jenis].label.toLowerCase(), jenis],
    [JENIS[jenis].cite.toLowerCase(), jenis],
  ])
);

const isNumberless = (name: string) =>
  NUMBERLESS_JENIS.some((jenis) => jenis === JENIS_BY_NAME.get(name));

const byLength = [...JENIS_BY_NAME.keys()].toSorted(
  (a, b) => b.length - a.length
);

// WARNING: longest name first, or "Peraturan Pemerintah Pengganti Undang-Undang" is read as a PP.
const alternatives = (names: string[]) =>
  names
    .join("|")
    .replaceAll("-", String.raw`[-\s]?`)
    .replaceAll(" ", "\\s+");

const NUMBERED = alternatives(byLength.filter((name) => !isNumberless(name)));
const NUMBERLESS = alternatives(byLength.filter(isNumberless));

const CITATION = new RegExp(
  String.raw`\b(?:(?<name>${NUMBERED})\s*(?:nomor|no\.?)?\s*(?<number>\d+)\s*(?:tahun|thn\.?|/|\s)\s*(?<year>\d{4})|(?<basic>${NUMBERLESS})(?:\s+(?:negara\s+republik\s+indonesia|nri))?(?:\s+tahun)?\s+(?<basicYear>\d{4}))\b`,
  "giu"
);

const jenisNamed = (written: string) => {
  const name = written.toLowerCase().replaceAll(/\s+/gu, " ");

  return (
    JENIS_BY_NAME.get(name) ??
    JENIS_BY_NAME.get(name.replaceAll("undang undang", "undang-undang")) ??
    JENIS_BY_NAME.get(name.replaceAll("undangundang", "undang-undang"))
  );
};

/** The addresses of the laws a text cites by number: "UU No. 13 Tahun 2003" -> "/uu/13/2003/", "UUD 1945" -> "/uud/1945/". */
export const citedLaws = (text: string) => {
  const addresses = [...text.matchAll(CITATION)].flatMap(({ groups }) => {
    const jenis = jenisNamed(groups?.name ?? groups?.basic ?? "");
    const tahun = groups?.year ?? groups?.basicYear;

    return jenis === undefined || tahun === undefined
      ? []
      : [
          lawUrl({
            jenis,
            tahun,
            ...(groups?.number !== undefined && {
              nomor: String(Number(groups.number)),
            }),
          }),
        ];
  });

  return [...new Set(addresses)];
};
