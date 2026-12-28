import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import {
  amendingLawLink,
  internalLink,
  unreadChange,
} from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";
import { readerText } from "./reader-text.ts";

const citation = v.object({
  label: v.string(),
  href: v.optional(amendingLawLink),
});

const collectionVersion = v.object({
  date: v.nullable(v.string()),
  title: v.string(),
  baseTitle: v.string(),
  status: v.nullable(v.object({ key: v.string(), label: v.string() })),
  amended: v.number(),
  base: v.object({ label: v.string(), href: internalLink }),
  textOf: v.optional(v.string()),
  amendments: v.array(citation),
  amendedBy: v.array(citation),
  versions: v.array(
    v.object({
      label: v.string(),
      date: v.nullable(v.string()),
      href: v.optional(internalLink),
      sub: v.optional(v.string()),
      missing: v.boolean(),
      inForce: v.boolean(),
      ids: v.array(v.string()),
    })
  ),
  incomplete: v.boolean(),
  missing: v.number(),
  unreadable: v.array(v.string()),
  unapplied: v.array(v.object({ ...citation.entries, whole: v.boolean() })),
  notes: v.record(
    v.string(),
    v.array(
      v.object({
        kind: v.picklist([
          "diubah",
          "disisipkan",
          "dihapus",
          "dinomori",
          "unreadable",
        ]),
        label: v.string(),
        href: v.optional(amendingLawLink),
        by: v.optional(v.string()),
      })
    )
  ),
  unread: v.optional(v.array(unreadChange)),
  text: readerText,
});

export type CollectionVersion = v.InferOutput<typeof collectionVersion>;

export const readCollectionVersion = async (slug: string, version: string) => {
  const text = await readActiveReleaseText(
    `collections/${slug}/${version}.json`
  );

  return text === null
    ? null
    : parseRecord(collectionVersion, text, `collection ${slug}/${version}`);
};
