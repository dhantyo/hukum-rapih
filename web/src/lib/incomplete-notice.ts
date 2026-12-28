import type { NoticeView } from "./document-view.ts";

/** What a merged text lacks, as its record says it (decision 0010). */
interface Lacking {
  incomplete: boolean;
  missing: number;
  unreadable: readonly string[];
  unapplied: readonly { label: string; href?: string; whole: boolean }[];
}

const NAMED_PASAL = 4;

const listed = (items: readonly string[]) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} dan ${items.at(-1)}`;

const unreadableOf = (pasal: readonly string[]) =>
  pasal.length > NAMED_PASAL
    ? `bunyi baru ${pasal.length} pasal belum terbaca`
    : `bunyi baru ${listed(pasal.map((num) => `Pasal ${num}`))} belum terbaca`;

const reasonsOf = ({ missing, unreadable, unapplied }: Lacking) => {
  const whole = unapplied.filter((law) => law.whole);
  const part = unapplied.filter((law) => !law.whole);

  return [
    ...(missing > 0 ? [`${missing} perubahan belum tersedia`] : []),
    ...(whole.length > 0
      ? [`${listed(whole.map(({ label }) => label))} belum diterapkan`]
      : []),
    ...(part.length > 0
      ? [
          `sebagian isi ${listed(part.map(({ label }) => label))} belum diterapkan`,
        ]
      : []),
    ...(unreadable.length > 0 ? [unreadableOf(unreadable)] : []),
  ];
};

/**
 * The warning above a merged text that is not complete: what it lacks, with a link to each law whose
 * changes are not all in it (decision 0089); none when it is complete.
 */
export const incompleteNotice = (lacking: Lacking) => {
  const reasons = reasonsOf(lacking).join("; ");

  return lacking.incomplete
    ? ({
        kind: "incomplete",
        text: `Teks ini belum lengkap${reasons === "" ? "" : `: ${reasons}`}.`,
        links: lacking.unapplied.flatMap(({ href, label }) =>
          href === undefined ? [] : [{ href, label: `Lihat ${label}` }]
        ),
      } satisfies NoticeView)
    : undefined;
};
