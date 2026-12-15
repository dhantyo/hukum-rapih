import { useLocation } from "@solidjs/router";
import { createContext, createMemo, createSignal } from "solid-js";
import * as v from "valibot";

import { compareSearch } from "./schemas.ts";

const LEADING_PASAL = /^PASAL\s*/u;

/** What a reader typed as a pasal ("pasal 17a", "17A") in the form the rows are matched in: "17A". */
export const normalizedPasal = (text: string) =>
  text.trim().toUpperCase().replace(LEADING_PASAL, "");

const remember = (text: string) => {
  const url = new URL(window.location.href);

  if (normalizedPasal(text) === "") {
    url.searchParams.delete("pasal");
  } else {
    url.searchParams.set("pasal", normalizedPasal(text));
  }

  window.history.replaceState(window.history.state, "", url);
};

/**
 * The pasal a comparison is narrowed to (`?v=a,b&pasal=5`). It is read from the address and kept
 * there without a navigation; the page holds it so the list of rows and the contents beside it
 * show the same rows.
 */
export const createPasalFilter = () => {
  const location = useLocation();

  const [typed, setTyped] = createSignal(
    () => v.parse(compareSearch, location.query).pasal ?? ""
  );

  const pasal = createMemo(() => normalizedPasal(typed()));

  return {
    typed,
    pasal,
    type: (text: string) => {
      setTyped(text);
      remember(text);
    },
  };
};

export const PasalFilterContext =
  createContext<ReturnType<typeof createPasalFilter>>();
