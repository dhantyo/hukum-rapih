import type { DraftBill, DraftDocument } from "../server/records/draft.ts";
import type { ReaderText } from "../server/records/reader-text.ts";
import { draftVersions } from "./compare.ts";
import type { Comparison } from "./compare.ts";
import { BILL_JENIS } from "./document-view.ts";
import type {
  DocumentBody,
  DocumentView,
  PanelSection,
  RelatedSection,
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
import { choiceOf } from "./version-choice.ts";

/** What a bill's own address reads. */
interface BillAddress {
  at: "bill";
  bill: DraftBill;
  /** The newest document with text, which the address shows; absent when no document has any. */
  newest?: OutlinedDraftText;
  /** The comparison the address asks for; null or absent when it asks for none. */
  comparison?: Comparison | null;
  /** The text of the newer compared document, which holds the pasal the comparison leaves unchanged. */
  unchanged?: ReaderText;
  /** A comparison is being read. */
  loading: boolean;
}

/** What a bill's address, or the address of one of its documents, reads. */
export type BillPage =
  | BillAddress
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

const documentView = (slug: string, shown: OutlinedDraftText) =>
  ({
    jenis: BILL_JENIS,
    crumbs: [
      // WARNING: "RUU" here and "Sedang dibahas" on the bill's own page name the same list; unifying them changes a page's text.
      { href: BILL_JENIS.root.href, label: "RUU" },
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
    body: { kind: "draft-text", slug, id: shown.document.id, loading: false },
    comparing: false,
    wideColumns: false,
  }) satisfies DocumentView;

const panelSections = (
  newest: OutlinedDraftText | undefined,
  comparison: Comparison | null | undefined
) => {
  if (newest === undefined) {
    return [];
  }

  return [
    comparison && comparison.chosen.length > 0
      ? { kind: "changes", rows: comparison.rows, draft: true }
      : { kind: "toc", text: newest.text },
  ] satisfies PanelSection[];
};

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

const billBody = (slug: string, page: BillAddress) => {
  if (page.comparison) {
    return {
      kind: "draft-compare",
      comparison: page.comparison,
      text: page.unchanged,
      loading: page.loading,
    } satisfies DocumentBody;
  }

  return page.newest
    ? ({
        kind: "draft-text",
        slug,
        id: page.newest.document.id,
        loading: page.loading,
      } satisfies DocumentBody)
    : ({
        kind: "draft-index",
        slug,
        stages: page.bill.stages,
        documents: page.bill.documents,
        loading: page.loading,
      } satisfies DocumentBody);
};

const billAddressView = (slug: string, page: BillAddress) => {
  const { bill, newest, comparison } = page;
  const versions = draftVersions(bill.documents);
  const [oldest, latest] = [versions.at(0), versions.at(-1)];
  const last = bill.stages.at(-1);
  const comparing = (comparison?.chosen.length ?? 0) > 0;

  const choice = choiceOf(
    bill.documents
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .map((document) => ({
        label: draftVersionName(document),
        date: document.date,
        href: document.hasText ? draftUrl(slug, document.id) : undefined,
        missing: !document.hasText,
        here: !comparison && document.id === newest?.document.id,
      })),
    comparison
  );

  return {
    jenis: BILL_JENIS,
    crumbs: [BILL_JENIS.root, { label: bill.name }],
    eyebrow: BILL_JENIS.label,
    title: bill.name,
    subtitle: bill.title,
    status: {
      kind: "status",
      state: "ruu",
      label: isPresent(bill.enacted_as) ? "Disahkan" : "Dibahas di DPR",
      changed: [],
      notes: last
        ? [{ text: `${stageLabel(last.stage)}, ${tanggal(last.date)}` }]
        : [],
    },
    versions: {
      versions: choice.versions,
      chosen: choice.chosen,
      base: "",
      merged: false,
      compareHref:
        oldest === undefined || latest === undefined || oldest === latest
          ? undefined
          : draftCompareUrl(slug, [oldest.id, latest.id]),
    },
    text: newest?.text,
    panel: {
      label: comparing ? "Yang berubah" : "Daftar isi",
      sections: panelSections(newest, comparison),
    },
    related: relatedSections(slug, bill, newest !== undefined),
    body: billBody(slug, page),
    comparing: comparison?.requested === true,
    wideColumns: comparing,
  } satisfies DocumentView;
};

/**
 * A bill's pages: its own address, which shows the text of its newest document (or its stages
 * and documents when none has text) or the comparison it is asked for, and the address of one of
 * its documents (decision 0046).
 */
export const billView = (slug: string, page: BillPage) => {
  const view: DocumentView =
    page.at === "document"
      ? documentView(slug, page.shown)
      : billAddressView(slug, page);

  return view;
};
