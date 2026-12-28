import type { Family } from "../server/records/law.ts";
import { lawCitation } from "./citation.ts";
import { cited, lawJenis, namedIn } from "./document-view.ts";
import type {
  DocumentView,
  Fact,
  LawLampiran,
  NoticeView,
  VersionStripView,
} from "./document-view.ts";
import { isGone } from "./labels.ts";
import { dateNotes, lawSections } from "./law-facts.ts";
import type { OutlinedLaw } from "./laws.ts";
import { hasMergedVersion, lawAddress, lawCompareUrl } from "./paths.ts";
import { regulationsUrl } from "./regulations.ts";
import { isPresent } from "./text.ts";
import { lawHeading } from "./titles.ts";
import { unreadNotice } from "./unread-notice.ts";
import { stripNotice } from "./version-notice.ts";
import { COMPARE_LABEL } from "./version-pair.ts";

const familyBase = (law: OutlinedLaw, family: Family) =>
  family.isBase
    ? law.path
    : (family.steps.find((step) => step.kind === "pokok")?.href ?? law.path);

const amendingLaws = (family: Family) =>
  family.steps.filter((step) => step.kind === "perubahan");

const amendingNotice = (family: Family, base: string) => {
  const made = family.versions.find((version) => version.made);
  const baseLabel = family.steps.find((step) => step.kind === "pokok")?.label;
  const before = family.versions[0]?.compareId;

  return family.isBase ||
    !hasMergedVersion(family.versions) ||
    !isPresent(made?.href) ||
    !isPresent(baseLabel)
    ? undefined
    : ({
        kind: "amending-law",
        text: `Perubahan atas ${baseLabel}`,
        links: [
          {
            href: lawAddress(made.href, base, true),
            label: `Teks ${baseLabel} setelah perubahan ini`,
          },
          ...(isPresent(before) && isPresent(made.compareId)
            ? [
                {
                  href: lawCompareUrl(base, [before, made.compareId]),
                  label: COMPARE_LABEL,
                },
              ]
            : []),
        ],
      } satisfies NoticeView);
};

const stripOf = (law: OutlinedLaw, family: Family) =>
  family.versions.length === 0
    ? undefined
    : ({
        versions: family.versions.map((version, index) => ({
          label: version.label,
          date: version.date,
          href: version.href,
          missing: version.kind === "missing",
          here: version.here,
          by:
            index === 0
              ? undefined
              : namedIn(version.label, amendingLaws(family)),
        })),
        base: familyBase(law, family),
        merged: hasMergedVersion(family.versions),
      } satisfies VersionStripView);

const baseFact = (law: OutlinedLaw, family: Family | undefined) => {
  const step = family?.steps.find((entry) => entry.kind === "pokok");

  return isPresent(step?.href) && step.href !== law.path
    ? ({
        label: "Naskah pokok",
        links: [{ label: step.label, href: step.href }],
      } satisfies Fact)
    : undefined;
};

const relatedOf = (law: OutlinedLaw) => {
  const base = baseFact(law, law.family);

  return lawSections({
    origin: law,
    first: base ? [base] : [],
    relations: {
      ...law,
      relations: law.relations.filter(
        (relation) =>
          relation.verb !== "mengubah" || relation.href !== base?.links[0].href
      ),
    },
    topics: law.topik,
    merged: false,
    gone: isGone(law.status),
  });
};

const lampiranOf = (law: OutlinedLaw) =>
  ({ law: law.path, names: law.lampiran ?? [] }) satisfies LawLampiran;

const noticeOf = (family: Family, strip: VersionStripView, gone: boolean) =>
  family.isBase
    ? stripNotice(strip, false, gone)
    : amendingNotice(family, strip.base);

const rulingName = (ruling: {
  putusan: string;
  url: string;
  dateLabel: string;
}) => ({
  label: `Putusan MK ${ruling.putusan} (${ruling.dateLabel})`,
  href: ruling.url,
});

const rulingNotes = (law: OutlinedLaw) => [
  ...(law.struck === undefined
    ? []
    : [{ text: "dibatalkan oleh", names: [rulingName(law.struck)] }]),
  ...(law.revived === undefined
    ? []
    : [{ text: "berlaku kembali menurut", names: [rulingName(law.revived)] }]),
];

/** A law's own text at its address (decision 0038). */
export const lawView = (law: OutlinedLaw) => {
  const jenis = lawJenis(law.path);
  const strip = law.family === undefined ? undefined : stripOf(law, law.family);

  return {
    jenis,
    crumbs: [
      ...jenis.trail,
      {
        href: regulationsUrl({ tahun: String(law.year) }),
        label: String(law.year),
      },
      ...(law.family?.isBase === true && strip?.merged === true
        ? [{ href: law.path, label: law.cite }, { label: "Teks asli" }]
        : [{ label: law.cite }]),
    ],
    eyebrow: law.title,
    title: lawHeading(law),
    status: {
      kind: "status",
      state: law.status,
      label: law.statusLabel ?? law.status,
      revokedBy: law.revokedBy.map(cited),
      notes: [...dateNotes(law), ...rulingNotes(law)],
    },
    versions: strip,
    text: law.text ?? undefined,
    related: relatedOf(law),
    body: law.text
      ? {
          kind: "law-text",
          path: law.path,
          lampiran: lampiranOf(law),
          cite: lawCitation(law.cite, law.path, strip),
        }
      : {
          kind: "missing",
          reason: law.missingText ?? "pending",
          pdf: law.pdf,
        },
    notice:
      law.family === undefined || strip === undefined
        ? undefined
        : noticeOf(law.family, strip, isGone(law.status)),
    warnings: [law.text ? unreadNotice(law.unread) : undefined].flatMap(
      (warning) => warning ?? []
    ),
    comparing: false,
  } satisfies DocumentView;
};
