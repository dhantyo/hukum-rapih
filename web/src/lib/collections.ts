import { prerendered } from "@solidjs/prerender";
import { GET } from "@solidjs/web/server-functions";
import * as v from "valibot";

import { readComparison } from "../server/comparison.ts";
import { readCatalog } from "../server/records/catalog.ts";
import type { CollectionVersion } from "../server/records/collection-version.ts";
import { readCollectionVersion } from "../server/records/collection-version.ts";
import { baseIdOf } from "./catalog-record.ts";
import type { CompareRequest } from "./compare.ts";
import { collectionVersion, slug } from "./schemas.ts";
import { outlineOf } from "./text-outline.ts";
import type { TextOutline } from "./text-outline.ts";

/** A merged version without its text and notes, which ship as the markup of `getCollectionTextView`. */
export type OutlinedCollectionVersion = Omit<
  CollectionVersion,
  "text" | "notes"
> & {
  text: TextOutline;
};

export const getCollections = prerendered(async () => {
  "use server";

  const catalog = await readCatalog();
  const laws = new Map(catalog.laws.map((law) => [law.id, law]));

  return catalog.koleksi.map((group) => {
    const baseId = baseIdOf(group);
    const base = baseId === undefined ? undefined : laws.get(baseId);

    return {
      ...group,
      u: base?.u ?? group.u,
      cite: base?.c ?? baseId ?? "",
      year: base?.y ?? 0,
      laws: group.mem.filter(([, role]) => role !== "digantikan").length,
    };
  });
});

export const getCollection = prerendered(
  async (collectionSlug: string, version = "latest") => {
    "use server";

    if (!v.is(slug, collectionSlug) || !v.is(collectionVersion, version)) {
      return null;
    }

    const catalog = await readCatalog();

    const collection = catalog.koleksi.find(
      (group) => group.slug === collectionSlug
    );

    if (!collection) {
      return null;
    }

    const merged = await readCollectionVersion(collectionSlug, version);

    if (merged === null) {
      return null;
    }

    const { notes: _notes, text, ...page } = merged;

    return {
      slug: collectionSlug,
      version,
      name: collection.name,
      named: collection.named,
      title: collection.t,
      path: version === "latest" ? collection.u : `${collection.u}${version}/`,
      merged: {
        ...page,
        text: outlineOf(text),
      } satisfies OutlinedCollectionVersion,
    };
  }
);

/** A merged version's text and notes, for `getCollectionTextView` and unchanged pasal in a comparison. */
export const getCollectionText = prerendered(
  async (collectionSlug: string, version = "latest") => {
    "use server";

    const merged =
      v.is(slug, collectionSlug) && v.is(collectionVersion, version)
        ? await readCollectionVersion(collectionSlug, version)
        : null;

    return merged === null ? null : { text: merged.text, notes: merged.notes };
  }
);

export const getCollectionComparison = GET(
  async (collectionSlug: string, request: CompareRequest) => {
    "use server";

    return v.is(slug, collectionSlug)
      ? await readComparison(collectionSlug, request)
      : null;
  }
);

export type CollectionComparisonView = NonNullable<
  Awaited<ReturnType<typeof getCollectionComparison>>
>;

export type Collection = NonNullable<Awaited<ReturnType<typeof getCollection>>>;
