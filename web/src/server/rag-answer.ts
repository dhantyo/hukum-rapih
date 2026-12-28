import type { ChatCitation } from "../lib/law-chat-schema.ts";
import { isPresent } from "../lib/text.ts";

const MARKER =
  /\s*[[【](?<numbers>\d+(?:\s*[,;]\s*\d+)*)(?:†[^\]】]*)?[\]】]/gu;

const BULLET = /^[^\S\n]*[*\-\u2011\u2013][^\S\n]+/gmu;
const HEADING = /^#{1,6}[^\S\n]+/gmu;
const EMPHASIS = /(?<stars>\*{1,2})(?=\S)(?<words>[^*\n]*\S)\k<stars>/gu;

const FOLLOW_UP = /(?:^|\n)\s*TANYA:[^\S\n]*(?<line>[^\n]+)\s*$/u;
const SOURCE_NUMBER = /\s*\[\d+\]/gu;
const MIN_CHOICES = 2;
const MAX_CHOICES = 4;

const askedBack = (text: string) => {
  const found = FOLLOW_UP.exec(text);

  if (found === null) {
    return { answer: text };
  }

  const answer = text.slice(0, found.index).trim();

  const [question, ...choices] = (found.groups?.line ?? "")
    .replaceAll(SOURCE_NUMBER, "")
    .split("|")
    .map((part) => part.trim())
    .filter(isPresent);

  return choices.length < MIN_CHOICES
    ? { answer: `${answer}\n\n${question ?? ""}`.trim() }
    : {
        answer,
        followUp: { question, choices: choices.slice(0, MAX_CHOICES) },
      };
};

/** The model's answer as plain text, with only the sources it names, numbered in the order it names them. A number that stands for no source is dropped. */
export const citedAnswer = (text: string, sources: ChatCitation[]) => {
  const citations: ChatCitation[] = [];

  const renumbered = text.replaceAll(MARKER, (marker, numbers: string) => {
    const places = numbers.split(/[,;]/u).flatMap((number) => {
      const source = sources.at(Number(number) - 1);

      if (Number(number) === 0 || source === undefined) {
        return [];
      }

      if (!citations.includes(source)) {
        citations.push(source);
      }

      return [`[${citations.indexOf(source) + 1}]`];
    });

    const space = marker.startsWith("[") || places.length === 0 ? "" : " ";

    return `${space}${[...new Set(places)].join("")}`;
  });

  return {
    ...askedBack(
      renumbered
        .replaceAll("] [", "][")
        .replaceAll(HEADING, "")
        .replaceAll(BULLET, "• ")
        .replaceAll(EMPHASIS, "$<words>")
        .trim()
    ),
    citations,
  };
};
