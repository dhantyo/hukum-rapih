import { createMemo } from "solid-js";

import { draftSpanEntries, spanEntries } from "./compare-span.ts";
import type { DocumentView } from "./document-view.ts";
import { outlineOfChanges } from "./nav-outline.ts";

/**
 * What a comparison changed, as the outline its side panel lists. A view is built again for any
 * change on the page, so each part is read through a memo that only moves when what the outline is
 * made of does.
 */
export const createPageNav = (view: () => DocumentView) => {
  const rows = createMemo(() => view().changes?.rows);
  const chapters = createMemo(() => view().changes?.chapters);
  const newer = createMemo(() => view().changes?.text);
  const draft = createMemo(() => view().changes?.draft === true);

  const outline = createMemo(() => {
    const changed = rows();

    if (changed === undefined) {
      return changed;
    }

    return outlineOfChanges(
      draft()
        ? draftSpanEntries(changed, newer())
        : spanEntries(changed, undefined, chapters())
    );
  });

  const chapterIds = () =>
    outline()?.chapters.map((chapter) => chapter.id) ?? [];

  return { outline, chapterIds };
};
