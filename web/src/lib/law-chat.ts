import { createContext, createSignal } from "solid-js";
import * as v from "valibot";

import {
  chatAnswer,
  chatError,
  HISTORY_CHARS,
  HISTORY_MESSAGES,
} from "./law-chat-schema.ts";
import type {
  ChatCitation,
  ChatFollowUp,
  ChatRequest,
  ChatTurn,
} from "./law-chat-schema.ts";
import type { LawyerTopic } from "./lawyer-topics.ts";

export interface ChatMessage extends ChatTurn {
  citations: ChatCitation[];
  followUp?: ChatFollowUp;
  topic?: LawyerTopic;
}

const readAnswer = async (response: Response) => {
  const payload: unknown = await response.json();
  const answer = v.safeParse(chatAnswer, payload);

  if (response.ok && answer.success) {
    return answer.output;
  }

  const failure = v.safeParse(chatError, payload);

  throw new Error(
    failure.success
      ? failure.output.error
      : "Jawaban tidak dapat dimuat. Coba lagi."
  );
};

const askLaws = async (request: ChatRequest, signal: AbortSignal) =>
  await readAnswer(
    await fetch("/api/rag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    })
  );

const failureText = (error: Error) => {
  if (error instanceof TypeError) {
    return "Sambungan terputus. Periksa jaringan lalu coba lagi.";
  }

  return error instanceof SyntaxError
    ? "Jawaban dari server tidak valid."
    : error.message;
};

/** The last messages as the server takes them. A question asked back stays whole at the end, so a typed "ya" can be understood. */
export const historyOf = (messages: readonly ChatMessage[]) =>
  messages.slice(-HISTORY_MESSAGES).map(({ role, content, followUp }) => {
    const asked = followUp === undefined ? "" : `\n\n${followUp.question}`;

    return {
      role,
      content: `${content.slice(0, Math.max(0, HISTORY_CHARS - asked.length))}${asked}`,
    };
  });

/** One conversation. It lives as long as the page is open and is stored nowhere. */
export const createLawChat = () => {
  const [messages, setMessages] = createSignal<readonly ChatMessage[]>([]);
  const [draft, setDraft] = createSignal("");
  const [error, setError] = createSignal("");
  const [pending, setPending] = createSignal(false);
  let request = new AbortController();

  const ask = async (text: string) => {
    const question = text.trim();

    if (pending() || question === "") {
      return;
    }

    const earlier = messages();

    request = new AbortController();

    const { signal } = request;

    setMessages([
      ...earlier,
      { role: "user", content: question, citations: [] },
    ]);
    setDraft("");
    setError("");
    setPending(true);

    try {
      const { answer, citations, followUp, topic } = await askLaws(
        { question, history: historyOf(earlier) },
        signal
      );

      setMessages((asked) => [
        ...asked,
        { role: "assistant", content: answer, citations, followUp, topic },
      ]);
    } catch (error_) {
      if (!(error_ instanceof Error)) {
        throw error_;
      }

      setMessages(earlier);
      setDraft(question);
      setError(signal.aborted ? "" : failureText(error_));
    } finally {
      setPending(false);
    }
  };

  const cancel = () => {
    request.abort();
  };

  const clear = () => {
    setMessages([]);
    setError("");
  };

  return { messages, draft, setDraft, error, pending, ask, cancel, clear };
};

/** The one conversation of an open site, shared by the floating chat and `/tanya/`. */
export const LawChatContext = createContext<ReturnType<typeof createLawChat>>();
