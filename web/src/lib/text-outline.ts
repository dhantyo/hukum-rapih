import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { splitExplanations } from "./explanations.ts";

/** What the page around a law text reads from it: its BAB and pasal without their content, its
 * pasal anchors, and which parts it has. The text itself ships as server markup. */
export interface TextOutline {
  body: AknNode[];
  anchors: ReaderText["anchors"];
  opening: boolean;
  closing: boolean;
  explanation: boolean;
}

const outlineNodes = (nodes: AknNode[]) =>
  nodes.map((node) => {
    const outlined: AknNode = {
      ...node,
      children: node.tag === "article" ? [] : outlineNodes(node.children),
    };

    return outlined;
  });

/** The outline of `text`. */
export const outlineOf = (text: ReaderText) => {
  const { byPasal, general } = splitExplanations(text);

  return {
    body: outlineNodes(text.body),
    anchors: text.anchors,
    opening: text.preface.length + text.preamble.length > 0,
    closing: text.conclusions.length > 0,
    explanation: byPasal.size > 0 || general.length > 0,
  } satisfies TextOutline;
};
