import type { ChatCitation } from "./law-chat-schema.ts";

const MARKER = /\[(?<number>\d+)\]/gu;
const ITEM = /^\s*(?<mark>•|\d+[.)])\s+(?<words>.+)$/u;

/** A run of an answer's text, or one of its source numbers ("[1]") with the pasal it stands for. */
export interface AnswerPart {
  text: string;
  source?: ChatCitation;
}

const HEADING = /^[^[\]]{1,40}:$/u;

/** A paragraph of an answer, a short line that heads what follows ("Aturannya:"), or a list with each item's own mark ("•", "1."). */
export type AnswerBlock =
  | { kind: "heading" | "paragraph"; parts: AnswerPart[] }
  | { kind: "list"; items: { mark: string; parts: AnswerPart[] }[] };

const partsOf = (text: string, citations: ChatCitation[]) => {
  const parts: AnswerPart[] = [];
  let end = 0;

  for (const marker of text.matchAll(MARKER)) {
    const source = citations[Number(marker.groups?.number) - 1];

    if (source !== undefined) {
      parts.push(
        { text: text.slice(end, marker.index) },
        { text: marker[0], source }
      );

      end = marker.index + marker[0].length;
    }
  }

  return [...parts, { text: text.slice(end) }].filter((part) => part.text);
};

/** An answer as paragraphs and lists, cut at its source numbers. A number without a source stays text. */
export const answerBlocks = (answer: string, citations: ChatCitation[]) => {
  const blocks: AnswerBlock[] = [];

  for (const line of answer.split("\n")) {
    const { mark, words } = ITEM.exec(line)?.groups ?? {};
    const last = blocks.at(-1);

    if (mark !== undefined && words !== undefined) {
      const item = { mark, parts: partsOf(words, citations) };

      if (last?.kind === "list") {
        last.items.push(item);
      } else {
        blocks.push({ kind: "list", items: [item] });
      }
    } else if (line.trim() !== "") {
      blocks.push({
        kind: HEADING.test(line.trim()) ? "heading" : "paragraph",
        parts: partsOf(line.trim(), citations),
      });
    }
  }

  return blocks;
};
