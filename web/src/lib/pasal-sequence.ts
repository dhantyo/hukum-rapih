import type { AknNode } from "../server/records/reader-text.ts";
import { ANCHOR_PREFIX } from "./anchors.ts";
import { pasalKey } from "./display.ts";
import type { TextOutline } from "./text-outline.ts";
import { isPresent } from "./text.ts";

/** One pasal in the order a text is read: a stop of the reader that shows one at a time (decision 0093). */
export interface PasalStop {
  /** Its segment in the address (`pasalKeyOf`): "27", "45a". */
  key: string;
  eId: string;
  /** "Pasal 27", or its printed heading when it has no number. */
  label: string;
  /** The headings it stands under, outermost first: the BAB, its Bagian, its Paragraf. */
  under: AknNode[];
}

/** The segment of its address that names the pasal `eId`: the number of its short anchor, else the id. */
export const pasalKeyOf = (eId: string, anchors: TextOutline["anchors"]) =>
  Object.hasOwn(anchors, eId) ? anchors[eId].slice(ANCHOR_PREFIX.length) : eId;

const stopOf = (
  node: AknNode,
  under: AknNode[],
  anchors: TextOutline["anchors"]
) => {
  const eId = node.eId ?? "";

  return {
    key: pasalKeyOf(eId, anchors),
    eId,
    label: isPresent(node.num)
      ? `Pasal ${node.num}`
      : (node.heading ?? "Pasal"),
    under,
  } satisfies PasalStop;
};

/** Every pasal of a text in reading order, across its BAB. */
export const pasalSequence = (text: Pick<TextOutline, "body" | "anchors">) => {
  const stops: PasalStop[] = [];

  const visit = (nodes: readonly AknNode[], under: AknNode[]) => {
    for (const node of nodes) {
      if (node.tag !== "article") {
        visit(node.children, [...under, node]);
      } else if (isPresent(node.eId)) {
        stops.push(stopOf(node, under, text.anchors));
      }
    }
  };

  visit(text.body, []);

  return stops;
};

/** Where the pasal an address names stands in `stops`, however its letters are cased ("45A"), or -1. */
export const stopIndex = (stops: readonly PasalStop[], key: string) => {
  const asked = key.toLowerCase();
  const exact = stops.findIndex((stop) => stop.key.toLowerCase() === asked);

  return exact === -1
    ? stops.findIndex((stop) => stop.key === pasalKey(key))
    : exact;
};
