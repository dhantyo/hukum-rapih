import type { AknNode } from "../server/records/reader-text.ts";

const WHITESPACE = /\s+/gu;
const NOT_KEY = /[^0-9a-z]+/gu;
const CUKUP_JELAS = /^cukup\s+jelas\.?$/iu;

/** Key used in pasal anchors: "27" -> "27", "45A" -> "45a". */
export const pasalKey = (num: string) =>
  num.toLowerCase().replaceAll(NOT_KEY, "");

const texts = (root: AknNode) => {
  const found: string[] = [];

  const visit = (node: AknNode) => {
    if (node.tag === "p") {
      found.push(node.text ?? "");

      return;
    }

    for (const child of node.children) {
      visit(child);
    }
  };

  visit(root);

  return found;
};

/** True when everything a Penjelasan entry says is "Cukup jelas." */
export const cukupJelas = (node: AknNode) => {
  const found = texts(node).filter((text) => text.trim() !== "");

  return (
    found.length > 0 && found.every((text) => CUKUP_JELAS.test(text.trim()))
  );
};

const PREVIEW_LENGTH = 90;
const TRAILING_WORD = /\s+\S*$/u;

/** First words of a pasal, shown next to its heading while it is folded. */
export const preview = (node: AknNode, max = PREVIEW_LENGTH) => {
  const text = texts(node).join(" ").replaceAll(WHITESPACE, " ").trim();

  return text.length > max
    ? `${text.slice(0, max).replace(TRAILING_WORD, "")}…`
    : text;
};

const OPENING_HEADS = /^(?:Menimbang|Mengingat|Memperhatikan)$/iu;

/** The opening clauses of a preamble (Menimbang, Mengingat, Memperhatikan), each headed by its
 * head as printed with the number of points in its list. */
export const openingSummary = (preamble: readonly AknNode[]) =>
  preamble.flatMap((node) => {
    if (node.heading === undefined || !OPENING_HEADS.test(node.heading)) {
      return [];
    }

    const count =
      node.children.find((child) => child.tag === "blockList")?.children
        .length ?? 0;

    return [count > 0 ? `${node.heading} (${count})` : node.heading];
  });

/** Whether the text itself has a part headed "PEMBUKAAN", as the UUD 1945 does: prose to read, not a list of grounds. */
export const hasPrintedOpening = (preamble: readonly AknNode[]) =>
  preamble[0]?.text === "PEMBUKAAN";
