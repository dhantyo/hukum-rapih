import type { Family } from "../server/records/law.ts";
import { changeYears, lawJenis } from "./document-view.ts";
import type {
  DocumentView,
  PanelSection,
  RelatedSection,
  VersionStripView,
} from "./document-view.ts";
import { tanggal } from "./labels.ts";
import type { ComparedLaw } from "./law-page.ts";
import type { OutlinedLaw } from "./laws.ts";
import { hasMergedVersion } from "./paths.ts";
import { regulationsUrl } from "./regulations.ts";
import { isPresent } from "./text.ts";
import { lawHeading } from "./titles.ts";
import { choiceOf } from "./version-choice.ts";

const familyBase = (law: OutlinedLaw, family: Family) =>
  family.isBase
    ? law.path
    : (family.steps.find((step) => step.kind === "pokok")?.href ?? law.path);

const choiceOfFamily = (family: Family, compared?: ComparedLaw) =>
  choiceOf(
    family.versions.map((version) => ({
      label: version.label,
      date: version.date,
      href: version.href,
      missing: version.kind === "missing",
      here: version.here,
    })),
    compared?.comparison
  );

const stripOf = (law: OutlinedLaw, family: Family, compared?: ComparedLaw) =>
  family.versions.length === 0
    ? undefined
    : ({
        ...choiceOfFamily(family, compared),
        base: familyBase(law, family),
        merged: hasMergedVersion(family.versions),
        compareHref: family.comparable && law.text !== null ? "?v=" : undefined,
      } satisfies VersionStripView);

const relatedOf = (law: OutlinedLaw) =>
  [
    {
      kind: "facts",
      title: "Keterangan",
      facts: [
        {
          label: "Ditetapkan",
          value: isPresent(law.date)
            ? `${tanggal(law.date)}${isPresent(law.place) ? `, ${law.place}` : ""}`
            : null,
        },
        { label: "Oleh", value: law.official },
        { label: "Pemrakarsa", value: law.initiator },
      ],
    },
    {
      kind: "facts",
      title: "Sumber",
      facts: [
        { label: "Halaman resmi", value: law.sourceName, href: law.source },
        {
          label: "PDF resmi",
          value: isPresent(law.pdf) ? "Unduh PDF" : null,
          href: law.pdf,
        },
        {
          label: "Salinan arsip",
          value: isPresent(law.archive) ? "archive.org" : null,
          href: law.archive,
        },
      ],
    },
  ] satisfies RelatedSection[];

const tocOf = (law: OutlinedLaw, compared?: ComparedLaw) =>
  (law.text
    ? [
        {
          kind: "toc",
          text: law.text,
          comparison: compared?.comparison,
          lampiran: { law: law.path, names: law.lampiran ?? [] },
        },
      ]
    : []) satisfies PanelSection[];

/** A law's own text at its address (decision 0038), with the comparison the address asks for. */
export const lawView = (law: OutlinedLaw, compared?: ComparedLaw) => {
  const jenis = lawJenis(law.path);

  return {
    jenis,
    crumbs: [
      jenis.root,
      {
        href: regulationsUrl({ tahun: String(law.year) }),
        label: String(law.year),
      },
      { label: law.cite },
    ],
    eyebrow: law.title,
    title: lawHeading(law),
    status: {
      kind: "status",
      state: law.status,
      label: law.statusLabel ?? law.status,
      revokedBy: law.revokedBy,
      changed: changeYears(law.family?.versions ?? []),
      notes: [
        ...(isPresent(law.date)
          ? [{ text: `ditetapkan ${tanggal(law.date)}` }]
          : []),
        ...law.relations.map((relation) => ({
          text: relation.verb,
          names: [relation],
        })),
      ],
    },
    versions:
      law.family === undefined ? undefined : stripOf(law, law.family, compared),
    text: law.text ?? undefined,
    panel: {
      label: "Daftar isi",
      sections: tocOf(law, compared),
    },
    related: relatedOf(law),
    body: law.text
      ? { kind: "law-text", path: law.path, compared }
      : {
          kind: "missing",
          reason: law.missingText ?? "pending",
          pdf: law.pdf,
        },
    comparing: compared !== undefined,
    wideColumns: false,
  } satisfies DocumentView;
};
