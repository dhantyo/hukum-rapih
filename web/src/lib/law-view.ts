import type { Family } from "../server/records/law.ts";
import { cited, lawJenis, namedIn, repealFacts } from "./document-view.ts";
import type {
  DocumentView,
  PanelSection,
  RelatedSection,
  VersionStripView,
} from "./document-view.ts";
import { tanggal } from "./labels.ts";
import type { OutlinedLaw } from "./laws.ts";
import { hasMergedVersion } from "./paths.ts";
import { regulationsUrl } from "./regulations.ts";
import { isPresent } from "./text.ts";
import { lawHeading } from "./titles.ts";

const familyBase = (law: OutlinedLaw, family: Family) =>
  family.isBase
    ? law.path
    : (family.steps.find((step) => step.kind === "pokok")?.href ?? law.path);

const amendingLaws = (family: Family) =>
  family.steps.filter((step) => step.kind === "perubahan");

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

const upperFirst = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const relationsOf = (law: OutlinedLaw) => {
  const facts = [
    ...law.relations.map((relation) => {
      const { label, href } = cited(relation);

      return { label: upperFirst(relation.verb), value: label, href };
    }),
    ...repealFacts(law.revokedBy),
  ];

  return facts.length === 0
    ? []
    : ([
        { kind: "facts", title: "Hubungan", facts },
      ] satisfies RelatedSection[]);
};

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
    ...relationsOf(law),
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

const tocOf = (law: OutlinedLaw) =>
  (law.text
    ? [
        {
          kind: "toc",
          text: law.text,
          lampiran: { law: law.path, names: law.lampiran ?? [] },
        },
      ]
    : []) satisfies PanelSection[];

/** A law's own text at its address (decision 0038). */
export const lawView = (law: OutlinedLaw) => {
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
      revokedBy: law.revokedBy.map(cited),
      notes: [],
    },
    versions: law.family === undefined ? undefined : stripOf(law, law.family),
    text: law.text ?? undefined,
    panel: {
      label: "Daftar isi",
      sections: tocOf(law),
    },
    related: relatedOf(law),
    body: law.text
      ? { kind: "law-text", path: law.path }
      : {
          kind: "missing",
          reason: law.missingText ?? "pending",
          pdf: law.pdf,
        },
    comparing: false,
  } satisfies DocumentView;
};
