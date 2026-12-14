import * as v from "valibot";

import { publishedChange } from "./change.ts";
import type { Change } from "./change.ts";
import { diffLine } from "./diff-line.ts";

export const comparedVersion = v.object({
  id: v.string(),
  label: v.string(),
  cite: v.string(),
  date: v.nullable(v.string()),
  gap: v.number(),
});

export const versionList = v.object({ versions: v.array(comparedVersion) });

const state = v.picklist(["text", "deleted", "unreadable", "absent"]);

const pasal = v.object({
  num: v.string(),
  before: state,
  after: state,
  lines: v.array(diffLine),
  numbered: v.optional(v.array(diffLine)),
});

export const versionPair = v.object({ pasal: v.array(pasal) });

export type CollectionVersions = v.InferOutput<typeof versionList>["versions"];

export type VersionPair = v.InferOutput<typeof versionPair>;

export type PairPasal = VersionPair["pasal"][number];

export type PasalState = PairPasal["before"];

const draftAnchor = v.pipe(v.string(), v.regex(/^[ab]-[\w.:-]+$/u));

const draftLine = v.object({
  ...diffLine.entries,
  ref: v.optional(
    v.object({
      label: v.string(),
      side: v.picklist(["a", "b"]),
      anchor: draftAnchor,
    })
  ),
});

const draftSide = v.object({ label: v.string() });

const draftRow = v.object({
  anchor: draftAnchor,
  status: publishedChange,
  renumbered: v.boolean(),
  moved: v.boolean(),
  weak: v.boolean(),
  chapter: v.optional(v.string()),
  a: v.optional(draftSide),
  b: v.optional(draftSide),
  lines: v.array(draftLine),
});

/** The part of a bill's pair file the comparer reads (`drafts/<slug>/comparisons/<pair>.json`):
 * every pasal of the two documents, paired by content in the pipeline (decision 0006), and the
 * totals the pipeline counted. */
export const draftPairFile = v.object({
  counts: v.pipe(
    v.object({
      sama: v.number(),
      berubah: v.number(),
      baru: v.number(),
      dihapus: v.number(),
      renumbered: v.number(),
      moved: v.number(),
    }),
    v.transform(({ sama, berubah, baru, dihapus, renumbered, moved }) => ({
      ...({
        same: sama,
        mod: berubah,
        ins: baru,
        del: dihapus,
      } satisfies Record<Change, number>),
      renumbered,
      moved,
    }))
  ),
  rows: v.array(draftRow),
});

export type DraftPair = v.InferOutput<typeof draftPairFile>;

export type DraftPairRow = DraftPair["rows"][number];
