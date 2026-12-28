import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { ANCHOR_PREFIX } from "./anchors.ts";
import { cukupJelas, pasalKey } from "./display.ts";
import { isPresent } from "./text.ts";

const PASAL_DEMI_PASAL = /pasal\s+demi\s+pasal/iu;
const PENJELASAN_TITLE = /^penjelasan$/iu;

export const isPenjelasanTitle = (node: AknNode) =>
  node.tag === "part" &&
  !isPresent(node.num) &&
  PENJELASAN_TITLE.test(node.heading ?? "");

const isEmptySectionWrapper = (node: AknNode) =>
  isPenjelasanTitle(node) ||
  PASAL_DEMI_PASAL.test(node.heading ?? "") ||
  node.children.length > 0;

const partition = (
  nodes: readonly AknNode[],
  bodyKeys: ReadonlySet<string>,
  byPasal: Map<string, AknNode>
) => {
  const remaining: AknNode[] = [];

  for (const node of nodes) {
    if (node.tag === "article") {
      if (cukupJelas(node)) {
        continue;
      }

      const key = isPresent(node.num) ? pasalKey(node.num) : "";

      if (key !== "" && bodyKeys.has(key) && !byPasal.has(key)) {
        byPasal.set(key, node);
        continue;
      }

      remaining.push(node);
    } else if (node.tag === "part") {
      const children = partition(node.children, bodyKeys, byPasal);

      if (children.length > 0 || !isEmptySectionWrapper(node)) {
        remaining.push({ ...node, children });
      }
    } else {
      remaining.push(node);
    }
  }

  return remaining;
};

/**
 * Splits a law's `penjelasan` into per-pasal entries keyed by `pasalKey` and the remaining general
 * or unmatched nodes, omitting `"Cukup jelas."` entries and empty section wrappers.
 */
export const splitExplanations = (
  text: Pick<ReaderText, "anchors" | "penjelasan">
) => {
  const bodyKeys = new Set(
    Object.values(text.anchors).map((alias) =>
      alias.slice(ANCHOR_PREFIX.length)
    )
  );

  const byPasal = new Map<string, AknNode>();
  const general = partition(text.penjelasan, bodyKeys, byPasal);

  return { byPasal, general };
};
