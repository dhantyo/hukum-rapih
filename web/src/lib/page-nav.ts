import { createMemo } from "solid-js";

import { draftSpanEntries, spanEntries } from "./compare-span.ts";
import type { DocumentView } from "./document-view.ts";
import { outlineOfChanges, outlineOfText } from "./nav-outline.ts";
import type { NavOutline } from "./nav-outline.ts";
import type { Place, PlaceTargets } from "./reading-place.ts";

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

  const comparison = createMemo(() => toc()?.comparison);
  const rows = createMemo(() => changes()?.rows);
  const chapters = createMemo(() => changes()?.chapters);
  const draft = createMemo(() => changes()?.draft === true);

  const outline = createMemo(() => {
    const changed = rows();
    const own = text();

    if (changed !== undefined) {
      return outlineOfChanges(
        draft()
          ? draftSpanEntries(changed, undefined, pasal())
          : spanEntries(changed, undefined, pasal(), chapters())
      );
    }

    return own === undefined ? undefined : outlineOfText(own, comparison());
  });

  const targets = () =>
    ({
      chapters: outline()?.chapters.map((chapter) => chapter.id) ?? [],
      pasal: [
        ...(outline()?.chapters.flatMap((chapter) =>
          chapter.cells.flatMap((cell) =>
            cell.id === undefined ? [] : [{ id: cell.id, chapter: chapter.id }]
          )
        ) ?? []),
        ...(outline()?.loose.flatMap((cell) =>
          cell.id === undefined ? [] : [{ id: cell.id }]
        ) ?? []),
      ],
    }) satisfies PlaceTargets;

  return {
    outline,
    targets,
    explanation,
    lampiran,
    changes: () => rows() !== undefined,
  };
};

/** The BAB and the pasal of a place, as the line "you are here" names them. */
export const whereOf = (outline: NavOutline, place: Place) => {
  const chapter = outline.chapters.find((one) => one.id === place.chapter);

  const cell = [
    ...outline.chapters.flatMap((one) => one.cells),
    ...outline.loose,
  ].find((one) => one.id === place.pasal);

  return {
    chapter: chapter === undefined ? undefined : chapter.label,
    heading: chapter?.heading,
    pasal: cell === undefined ? undefined : `Pasal ${cell.num}`,
  };
};
