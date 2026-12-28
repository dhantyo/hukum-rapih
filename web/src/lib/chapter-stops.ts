import type { AknNode } from "../server/records/reader-text.ts";
import { CONCLUSIONS_ID, EXPLANATION_ID } from "./anchors.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";

type Chapters = Pick<TextOutline, "body" | "anchors">;

/** The BAB of a text in reading order: the stops of a reader who takes one BAB at a time (decision 0107). None for a text without BAB. */
export const chapterStops = (text: Chapters) =>
  text.body.flatMap((node) =>
    node.tag === "chapter" && isPresent(node.eId)
      ? [
          {
            id: node.eId,
            label: isPresent(node.num) ? `BAB ${node.num}` : "BAB",
            heading: node.heading,
          },
        ]
      : []
  );

const idsIn = (root: AknNode, anchors: Chapters["anchors"]) => {
  const ids: string[] = [];

  const visit = (node: AknNode) => {
    if (isPresent(node.eId)) {
      ids.push(node.eId);

      if (Object.hasOwn(anchors, node.eId)) {
        ids.push(anchors[node.eId]);
      }
    }

    for (const child of node.children) {
      visit(child);
    }
  };

  visit(root);

  return ids;
};

const isAfterBody = (id: string) =>
  id === CONCLUSIONS_ID || id.startsWith(EXPLANATION_ID);

/**
 * Which of the `chapterStops` shows the element `id`: the BAB it is in, the last for what follows the
 * body (Penutup, Penjelasan), else the first, which has the Pembukaan.
 */
export const chapterIndexOf = (text: Chapters, id: string) => {
  const stops = chapterStops(text);

  if (isAfterBody(id)) {
    return stops.length - 1;
  }

  const chapter = text.body.find((node) =>
    idsIn(node, text.anchors).some(
      (own) => own === id || id.startsWith(`${own}__`)
    )
  );

  return Math.max(
    0,
    stops.findIndex((stop) => stop.id === chapter?.eId)
  );
};
