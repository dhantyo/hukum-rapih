import type { DraftBill, DraftDocument } from "../server/records/draft.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { draftCitation } from "./citation.ts";
import { draftVersions } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import { BILL_JENIS } from "./document-view.ts";
import type {
  DocumentBody,
  DocumentView,
  RelatedSection,
  StripVersion,
} from "./document-view.ts";
import type { OutlinedDraftText } from "./drafts.ts";
import {
  docTypeLabel,
  draftVersionName,
  provenanceKey,
  stageLabel,
  tanggal,
} from "./labels.ts";
import { draftCompareUrl, draftUrl } from "./paths.ts";
import { isPresent } from "./text.ts";
import { chosenPair, columnOptions, originalLink } from "./version-pair.ts";

/** What a bill's own address reads. */
interface BillAddress {
  at: "bill";
  bill: DraftBill;
  /** The newest document with text, which the address shows; absent when no document has any. */
  newest?: OutlinedDraftText;
}

/** What a bill's comparison address reads (decision 0055). */
interface BillComparison {
  at: "comparison";
  bill: DraftBill;
  /** Absent while the browser fetches it. */
  comparison?: Comparison;
  /** The text of the newer compared document, which holds the pasal the comparison leaves unchanged. */
  unchanged?: ReaderText;
  /** A comparison is being read again, after the reader chose other versions. */
  loading: boolean;
}

/** What a bill's addresses read: the bill, one of its documents, or the comparison of two. */
export type BillPage =
  | BillAddress
  | BillComparison
  | { at: "document"; shown: OutlinedDraftText };

const billFacts = (bill: DraftBill) => [
  { label: "Pengusul", value: bill.initiator },
  { label: "Judul sebelumnya", value: bill.former_titles?.join("; ") },
  { label: "Disahkan sebagai", value: bill.enacted_as },
  {
    label: "Versi teks",
    value: `${bill.documents.filter((document) => document.hasText).length} dari ${bill.documents.length} dokumen yang diketahui`,
  },
  {
    label: "Halaman DPR",
    value: isPresent(bill.dpr_page) ? "dpr.go.id" : null,
    href: bill.dpr_page,
  },
];

const documentFacts = (document: DraftDocument) => [
  { label: "Keterangan", value: document.label },
  { label: "Catatan", value: document.note },
  { label: "Diperoleh dari", value: document.obtained_by },
  {
    label: "Sumber",
    value: isPresent(document.source_url)
      ? new URL(document.source_url).hostname
      : null,
    href: document.source_url,
  },
  {
    label: "Salinan arsip",
    value: isPresent(document.archive_url) ? "PDF di archive.org" : null,
    href: document.archive_url,
  },
];

interface Dated {
  id: string;
  type: string;
  date: string;
}

const chronological = (self: Dated, other: Dated) =>
  draftVersions(
    [self, other].map((document) => ({ ...document, hasText: true }))
  ).map((version) => version.id);

const compareLinks = (slug: string, record: OutlinedDraftText) =>
  record.comparable.map((other) => ({
    href: draftCompareUrl(slug, chronological(record.document, other)),
    label: `Bandingkan dengan ${docTypeLabel(other.type)} (${tanggal(other.date)})`,
  }));

const draftBody = (slug: string, name: string, document: DraftDocument) =>
  ({
    kind: "draft-text",
    slug,
    id: document.id,
    cite: draftCitation(name, draftVersionName(document), slug, document.id),
  }) satisfies DocumentBody;

const documentView = (slug: string, shown: OutlinedDraftText) =>
  ({
    jenis: BILL_JENIS,
    crumbs: [
      ...BILL_JENIS.trail,
      { href: draftUrl(slug), label: shown.name },
      { label: draftVersionName(shown.document) },
    ],
    eyebrow: shown.name,
    title: `${docTypeLabel(shown.document.type)}, ${tanggal(shown.document.date)}`,
    subtitle: shown.document.ruu_title ?? shown.title,
    status: {
      kind: "provenance",
      provenance: provenanceKey(shown.document.provenance),
    },
    text: shown.text,
    panel: {
      label: "Daftar isi",
      sections: [{ kind: "toc", text: shown.text }],
    },
    related: [
      {
        kind: "facts",
        title: "Dokumen",
        facts: documentFacts(shown.document),
        links: compareLinks(slug, shown),
      },
    ],
    body: draftBody(slug, shown.name, shown.document),
    comparing: false,
  }) satisfies DocumentView;

const journeyOf = (slug: string, bill: DraftBill) =>
  [
    { kind: "stages", stages: bill.stages },
    { kind: "documents", slug, documents: bill.documents },
  ] satisfies RelatedSection[];

const relatedSections = (slug: string, bill: DraftBill, hasText: boolean) =>
  [
    { kind: "facts", title: "Keterangan", facts: billFacts(bill) },
    ...(hasText ? journeyOf(slug, bill) : []),
  ] satisfies RelatedSection[];

const billBody = (slug: string, page: BillAddress) =>
  page.newest
    ? draftBody(slug, page.bill.name, page.newest.document)
    : ({
        kind: "draft-index",
        slug,
        stages: page.bill.stages,
        documents: page.bill.documents,
      } satisfies DocumentBody);

const billHead = (bill: DraftBill) => {
  const last = bill.stages.at(-1);

  return {
    jenis: BILL_JENIS,
    eyebrow: BILL_JENIS.label,
    title: bill.name,
    subtitle: bill.title,
    status: {
      kind: "status",
      state: "ruu",
      label: isPresent(bill.enacted_as) ? "Disahkan" : "Dibahas di DPR",
      notes: last
        ? [{ text: `${stageLabel(last.stage)}, ${tanggal(last.date)}` }]
        : [],
    },
  } satisfies Partial<DocumentView>;
};

const stripPoints = (
  slug: string,
  bill: DraftBill,
  hereId: string | undefined
) =>
  bill.documents
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .map(
      (document) =>
        ({
          label: docTypeLabel(document.type),
          date: document.date,
          href: document.hasText ? draftUrl(slug, document.id) : undefined,
          missing: !document.hasText,
          here: document.id === hereId,
          id: document.hasText ? document.id : undefined,
        }) satisfies StripVersion
    );

const billAddressView = (slug: string, page: BillAddress) => {
  const { bill, newest } = page;
  const points = stripPoints(slug, bill, newest?.document.id);

  return {
    ...billHead(bill),
    crumbs: [...BILL_JENIS.trail, { label: bill.name }],
    versions: {
      versions: points,
      base: "",
      merged: false,
      compare: originalLink(points, (pair) => draftCompareUrl(slug, pair)),
    },
    text: newest?.text,
    panel: {
      label: "Daftar isi",
      sections: newest ? [{ kind: "toc", text: newest.text }] : [],
    },
    related: relatedSections(slug, bill, newest !== undefined),
    body: billBody(slug, page),
    comparing: false,
  } satisfies DocumentView;
};

const billComparisonView = (slug: string, page: BillComparison) => {
  const { bill, comparison } = page;
  const points = stripPoints(slug, bill, undefined);

  return {
    ...billHead(bill),
    crumbs: [
      ...BILL_JENIS.trail,
      { href: draftUrl(slug), label: bill.name },
      { label: "Bandingkan" },
    ],
    versions: {
      versions: points,
      chosen: chosenPair(comparison),
      base: "",
      merged: false,
    },
    panel: {
      label: "Yang berubah",
      sections: [
        {
          kind: "changes",
          rows: comparison?.rows ?? [],
          draft: true,
          text: page.unchanged,
        },
      ],
    },
    related: relatedSections(slug, bill, true),
    body: comparison
      ? {
          kind: "draft-compare",
          comparison,
          options: columnOptions(points, comparison.versions),
          text: page.unchanged,
          loading: page.loading,
        }
      : { kind: "compare-pending" },
    comparing: true,
  } satisfies DocumentView;
};

/**
 * A bill's pages: its own address, which shows the text of its newest document (or its stages
 * and documents when none has text), the address of one of its documents (decision 0046) and the
 * comparison of two of them (decision 0055).
 */
export const billView = (slug: string, page: BillPage) => {
  const view: DocumentView = (() => {
    if (page.at === "document") {
      return documentView(slug, page.shown);
    }

    return page.at === "comparison"
      ? billComparisonView(slug, page)
      : billAddressView(slug, page);
  })();

  return view;
};
