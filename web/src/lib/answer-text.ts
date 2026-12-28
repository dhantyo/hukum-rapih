import type { ChatCitation } from "./law-chat-schema.ts";

/** An answer as plain text to paste elsewhere: its numbered sources follow, each with its full address. */
export const answerText = (
  answer: string,
  citations: readonly ChatCitation[],
  origin: string
) => {
  if (citations.length === 0) {
    return answer;
  }

  const sources = citations.map(
    ({ label, citation, revoked, href }, index) =>
      `[${index + 1}] ${label}, ${citation}${revoked ? " (tidak berlaku)" : ""}: ${new URL(href, origin).href}`
  );

  return `${answer}\n\nSumber:\n${sources.join("\n")}`;
};
