import type { TextLink } from "../server/records/reader-text.ts";

export interface TextPart {
  text: string;
  href?: string;
}

/**
 * A paragraph's text cut into plain parts and linked parts: each link marks the first
 * occurrence of its words after the link before it, as the pipeline wrote them in order.
 */
export const linkedParts = (text: string, links: readonly TextLink[] = []) => {
  const parts: TextPart[] = [];
  let from = 0;

  for (const link of links) {
    const at = text.indexOf(link.text, from);

    if (at === -1) {
      continue;
    }

    if (at > from) {
      parts.push({ text: text.slice(from, at) });
    }

    parts.push({ text: link.text, href: link.href });
    from = at + link.text.length;
  }

  if (from < text.length) {
    parts.push({ text: text.slice(from) });
  }

  return parts;
};
