import type { Collection, CollectionComparisonView } from "./collections.ts";
import { firstToLatestHref } from "./compare.ts";
import { changeYears, lawJenis } from "./document-view.ts";
import type { DocumentView } from "./document-view.ts";
import { tanggal } from "./labels.ts";
import { regulationsUrl } from "./regulations.ts";
import { isPresent } from "./text.ts";

/** A merged version of a collection on its base law's address (decision 0038). */
export const mergedView = (
  collection: Collection,
  comparison: CollectionComparisonView | null,
  lampiran?: { law: string; names: readonly string[] }
) => {
  const version = collection.merged;
  const jenis = lawJenis(version.base.href);
  const year = version.base.href.split("/").at(-2) ?? "";
  const here = version.versions.find((entry) => entry.href === collection.path);

  const amending = here
    ? version.amendments.filter((amendment) =>
        here.label.includes(amendment.label)
      )
    : [];

  return {
    jenis,
    crumbs: [
      jenis.root,
      { href: regulationsUrl({ tahun: year }), label: year },
      { label: version.base.label },
    ],
    eyebrow: version.baseTitle,
    title: version.title,
    subtitle: collection.named ? collection.title : undefined,
    status: {
      kind: "status",
      state: version.status?.key,
      label: version.status?.label,
      changed: changeYears(version.versions),
      generated: true,
      notes: [
        ...(isPresent(here?.date)
          ? [{ text: `teks per ${tanggal(here.date)}` }]
          : []),
        ...(amending.length > 0 ? [{ text: "setelah", names: amending }] : []),
      ],
    },
    versions: {
      versions: version.versions.map((entry) => ({
        label: entry.label,
        date: entry.date,
        href: entry.href,
        missing: entry.missing,
        here: entry.href === collection.path,
      })),
      base: version.base.href,
      merged: true,
      compareHref:
        comparison === null ? undefined : firstToLatestHref(comparison),
    },
    text: version.text,
    panel: {
      label: "Daftar isi",
      sections: [
        { kind: "toc", text: version.text, lampiran },
        { kind: "facts", title: "Undang-undang", facts: version.facts },
      ],
    },
    body: { kind: "merged-text", collection, comparison },
    comparing: comparison?.requested === true,
    wideColumns: (comparison?.chosen.length ?? 0) > 0,
  } satisfies DocumentView;
};
