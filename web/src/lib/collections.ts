import { prerendered } from "@solidjs/prerender";
import { GET } from "@solidjs/web/server-functions";
import * as v from "valibot";

import { readComparison } from "../server/comparison.ts";
import { readCatalog } from "../server/records/catalog.ts";
import { readCollectionVersions } from "../server/records/collection-comparison.ts";
import type { CollectionVersion } from "../server/records/collection-version.ts";
import { readCollectionVersion } from "../server/records/collection-version.ts";
import { readLaw } from "../server/records/law.ts";
import type { CompareRequest } from "./compare.ts";
import { originOf } from "./law-facts.ts";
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
    const compared = await readCollectionVersions(collectionSlug);
    const base = await readLaw(merged.base.href);

    return {
      slug: collectionSlug,
      version,
      name: collection.name,
      named: collection.named,
      title: collection.t,
      path: version === "latest" ? collection.u : `${collection.u}${version}/`,
      comparedIds: compared?.map((entry) => entry.id) ?? [],
      relations: base?.relations ?? [],
      revokedBy: base?.revokedBy ?? [],
      origin: base === null ? undefined : originOf(base),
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

    return merged === null
      ? null
      : { law: merged.base.href, text: merged.text, notes: merged.notes };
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
