import { describe, expect, it } from "vitest";

import { HISTORY_CHARS } from "./law-chat-schema.ts";
import { historyOf } from "./law-chat.ts";

describe(historyOf, () => {
  it("keeps the question asked back whole when a long answer is cut", () => {
    const [{ content }] = historyOf([
      {
        role: "assistant",
        content: "a".repeat(HISTORY_CHARS),
        citations: [],
        followUp: { question: "Sudah setahun?", choices: ["Ya", "Belum"] },
      },
    ]);

    expect(content).toHaveLength(HISTORY_CHARS);
    expect(content.endsWith("a\n\nSudah setahun?")).toBeTruthy();
  });
});
