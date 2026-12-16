import { createEffect, createMemo } from "solid-js";
import type * as v from "valibot";

import { useCollectionComparison } from "../lib/collection-page.ts";
import type { Collection } from "../lib/collections.ts";
import { useLandOnHash } from "../lib/land-on-hash.ts";
import { mergedView } from "../lib/merged-view.ts";
import type { compareSearch } from "../lib/schemas.ts";
import { DocumentPage } from "./document-page.tsx";

type CompareSearch = v.InferOutput<typeof compareSearch>;

/**
 * A collection's comparison page with its comparison read: it holds until the browser has built
 * it (the boundary above shows the page without), and a later choice of other versions keeps the
 * one on screen until the new one is ready. Loaded only in the browser (`clientOnly`).
 */
const ComparedCollection = (props: {
  collection: Collection;
  search: () => CompareSearch;
  onReady: () => void;
}) => {
  useLandOnHash();

  const comparison = useCollectionComparison(
    () => props.collection.slug,
    () => props.search()
  );

  createEffect(comparison, () => {
    props.onReady();
  });

  const view = createMemo(() =>
    mergedView(props.collection, {
      at: "comparison",
      comparison: comparison() ?? undefined,
    })
  );

  return <DocumentPage view={view()} />;
};

export default ComparedCollection;
