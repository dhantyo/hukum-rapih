import { createMemo } from "solid-js";

import { draftSpanEntries, spanEntries } from "./compare-span.ts";
import type { DocumentView } from "./document-view.ts";
import {
  narrowedCells,
  outlineOfChanges,
  outlineOfText,
} from "./nav-outline.ts";

/**
 * The contents of a document page: the outline of its text, or of what a comparison changed, and
 * where the reader is in it. A view is built again for any change on the page, so each part is
 * read through a memo that only moves when what the outline is made of does.
 */
export const createPageNav = (
  view: () => DocumentView,
  pasal: () => string
) => {
  const sections = createMemo(() => view().panel.sections);

  const toc = createMemo(
    () => sections().flatMap((one) => (one.kind === "toc" ? [one] : []))[0]
  );

  const changes = createMemo(
    () => sections().flatMap((one) => (one.kind === "changes" ? [one] : []))[0]
  );

  const text = createMemo(() => toc()?.text);
  const explanation = createMemo(() => text()?.explanation);

  const lampiran = createMemo(() => toc()?.lampiran, {
    equals: (a, b) =>
      a?.law === b?.law &&
      a?.names.length === b?.names.length &&
      (a?.names.every((name, index) => name === b?.names[index]) ?? true),
  });

  const rows = createMemo(() => changes()?.rows);
  const chapters = createMemo(() => changes()?.chapters);
  const draft = createMemo(() => changes()?.draft === true);

  const entries = createMemo(() => {
    const changed = rows();

    if (changed === undefined) {
      return changed;
    }

    return draft()
      ? draftSpanEntries(changed, undefined)
      : spanEntries(changed, undefined, chapters());
  });

  const outline = createMemo(() => {
    const listed = entries();
    const own = text();

    if (listed !== undefined) {
      return outlineOfChanges(listed);
    }

    return own === undefined ? undefined : outlineOfText(own);
  });

  const narrowed = createMemo(() => {
    const listed = entries();

    return listed !== undefined && pasal() !== ""
      ? narrowedCells(listed, pasal())
      : undefined;
  });

  const chapterIds = () =>
    outline()?.chapters.map((chapter) => chapter.id) ?? [];

  return {
    outline,
    narrowed,
    chapterIds,
    explanation,
    lampiran,
    changes: () => rows() !== undefined,
  };
};
