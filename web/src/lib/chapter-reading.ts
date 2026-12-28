import { useLocation } from "@solidjs/router";
import { createMemo } from "solid-js";
import * as v from "valibot";

import { useHydrated } from "./after-hydration.ts";
import { chapterIndexOf, chapterStops } from "./chapter-stops.ts";
import { queryOf } from "./paths.ts";
import { readingSearch } from "./schemas.ts";
import type { TextOutline } from "./text-outline.ts";

/** Whether the query of an address asks for one BAB at a time. */
export const asksForChapter = (search: string) =>
  v.parse(readingSearch, queryOf(search)).baca === "bab";

/**
 * Whether the address asks for one BAB at a time (`?baca=bab`), and which: the one its hash is in.
 * A page is prerendered whole, so the answer is "no" until it has hydrated.
 */
export const createChapterReading = (text: () => TextOutline | undefined) => {
  const location = useLocation();
  const ready = useHydrated();

  const stops = createMemo(() => {
    const shown = text();

    return shown === undefined ? [] : chapterStops(shown);
  });

  const index = createMemo(() => {
    const shown = text();

    const asked = ready() && asksForChapter(location.search);

    return asked && shown !== undefined && stops().length > 0
      ? chapterIndexOf(shown, decodeURIComponent(location.hash.slice(1)))
      : undefined;
  });

  const shown = createMemo(() => {
    const at = index();

    return at === undefined ? undefined : stops()[at];
  });

  return { stops, index, shown };
};
