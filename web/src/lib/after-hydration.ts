import { createSignal, onSettled } from "solid-js";
import type * as v from "valibot";

import type { compareSearch } from "./schemas.ts";

type CompareSearch = v.InferOutput<typeof compareSearch>;

// WARNING: prerendered pages have no query string, so `?v=` and `?q=` stay hidden until the page has hydrated, or hydration would not match the HTML.
let hydrated = false;

/** False on the server and until the page has hydrated, so the first render matches the prerendered HTML; true after. */
export const useHydrated = () => {
  const [ready, setReady] = createSignal(hydrated);

  onSettled(() => {
    hydrated = true;
    setReady(true);
  });

  return ready;
};

/** The address without the versions to compare: what the server renders and the first render shows. */
export const withoutVersions = (search: CompareSearch) =>
  ({ ...search, v: undefined }) satisfies CompareSearch;

/** `search` once the page has hydrated, else without `v`: a comparison is built in the browser. */
export const useHydratedSearch = (search: () => CompareSearch) => {
  const ready = useHydrated();

  return () => (ready() ? search() : withoutVersions(search()));
};
