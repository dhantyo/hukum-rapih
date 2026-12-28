import * as v from "valibot";

import { lawyerTopic } from "./lawyer-topics.ts";

export const QUESTION_MIN_CHARS = 2;
export const QUESTION_MAX_CHARS = 1000;

/** The earlier messages a question carries, so "bagaimana kalau kontrak?" can be understood. */
export const HISTORY_MESSAGES = 6;
export const HISTORY_CHARS = 2000;

export const chatRequest = v.object({
  question: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(QUESTION_MIN_CHARS),
    v.maxLength(QUESTION_MAX_CHARS)
  ),
  history: v.optional(
    v.pipe(
      v.array(
        v.object({
          role: v.picklist(["user", "assistant"]),
          content: v.pipe(v.string(), v.maxLength(HISTORY_CHARS)),
        })
      ),
      v.maxLength(HISTORY_MESSAGES)
    ),
    []
  ),
});

export type ChatRequest = v.InferOutput<typeof chatRequest>;

export type ChatTurn = ChatRequest["history"][number];

/** A pasal an answer rests on; the answer names it by its place in the list, "[1]" for the first. */
export const chatCitation = v.object({
  href: v.string(),
  title: v.string(),
  label: v.string(),
  citation: v.string(),
  revoked: v.boolean(),
  excerpts: v.array(v.string()),
});

export type ChatCitation = v.InferOutput<typeof chatCitation>;

/** What the assistant asks back when the answer depends on it, with replies to choose from. */
export const chatFollowUp = v.object({
  question: v.string(),
  choices: v.array(v.string()),
});

export type ChatFollowUp = v.InferOutput<typeof chatFollowUp>;

export const chatAnswer = v.object({
  answer: v.string(),
  citations: v.array(chatCitation),
  followUp: v.optional(chatFollowUp),
  topic: v.optional(lawyerTopic),
});

export type ChatAnswer = v.InferOutput<typeof chatAnswer>;

export const chatError = v.object({ error: v.string() });
