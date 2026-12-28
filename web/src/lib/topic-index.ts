import { norm } from "./search-query.ts";

const INSIDE_WORD_LENGTH = 4;

const holds = (name: string, word: string) =>
  word.length >= INSIDE_WORD_LENGTH
    ? name.includes(word)
    : name.split(" ").some((part) => part.startsWith(word));

/**
 * The topics whose name has every word of `query`, the shortest name first, since the words say
 * most about it. A word of four letters or more also counts inside another, because Indonesian
 * builds words around a root: "tanah" finds PERTANAHAN and "pajak" PERPAJAKAN. A topic's aliases
 * count as words of its name.
 */
export const matchTopics = <
  Topic extends { name: string; aliases?: readonly string[] },
>(
  topics: readonly Topic[],
  query: string
) => {
  const words = norm(query).split(" ");

  return words[0] === ""
    ? []
    : topics
        .filter(({ name, aliases = [] }) => {
          const text = norm([name, ...aliases].join(" "));

          return words.every((word) => holds(text, word));
        })
        .toSorted((a, b) => a.name.length - b.name.length);
};

/** Topics sorted by name, split where the first letter changes. */
export const groupByLetter = <Topic extends { name: string }>(
  topics: readonly Topic[]
) => {
  const groups: { letter: string; topics: Topic[] }[] = [];

  for (const topic of topics) {
    const letter = topic.name.charAt(0);
    const last = groups.at(-1);

    if (last?.letter === letter) {
      last.topics.push(topic);
    } else {
      groups.push({ letter, topics: [topic] });
    }
  }

  return groups;
};
