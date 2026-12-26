import type { Pagefind, PagefindResult, SearchHit } from "./pagefind.ts";
import { quoteOf, withoutPasalHeading } from "./pasal-text.ts";
import type { Quote } from "./pasal-text.ts";
import { jenisOf, lawCite } from "./paths.ts";
import {
  asksAmount,
  asksPenalty,
  mentions,
  searchTerms,
  statesAmount,
  wordPairs,
  wordsOf,
} from "./question.ts";
import type { SearchTerm } from "./question.ts";
import type { SiteJenis } from "./schemas.ts";

const CANDIDATES_READ = 40;

const SHOWN = 3;

const MIN_WORD_COVERAGE = 0.6;

const MATCH = 0.6;
const PAIR = 0.8;
const IN_TITLE = 0.35;
const IN_OPENING = 0.3;
const OPENING_WORDS = 20;

const DEFINITIONS = 0.75;
const UNASKED_PENALTY = 0.8;
const NO_NUMBER = 0.9;
const PART_WITHOUT_AMOUNT = 0.5;
const OLDEST = 0.85;
const FIRST_YEAR = 1945;
const YEARS = 80;

const JENIS_PRIOR = {
  uud: 1.15,
  "uud-perubahan": 1.15,
  uu: 1.15,
  perppu: 1.1,
  pp: 1,
  perpres: 0.9,
} as const satisfies Record<SiteJenis, number>;

const AMENDMENTS_UNKNOWN = new Set<SiteJenis>(["pp", "perpres"]);

const YEAR = /\/(?<year>\d{4})\//u;
const DIGIT = /\d/u;
const PENALTY_TEXT = /dipidana|sanksi administratif/u;
const DEFINITION_TEXT = "yang dimaksud dengan";

export interface PasalAnswer {
  url: string;
  cite: string;
  label: string;
  title: string;
  quote: Quote;
  /** Why the text may not be the law's newest wording. */
  caution: "incomplete" | "untracked" | undefined;
}

interface FoundTerm extends SearchTerm {
  weight: number;
  best: ReadonlyMap<string, number>;
}

const asQuery = (words: string) => (words.includes(" ") ? `"${words}"` : words);

const add = (totals: Map<string, number>, id: string, amount: number) => {
  totals.set(id, (totals.get(id) ?? 0) + amount);
};

const pasalCount = async (index: Pagefind) => {
  const { jenis = {} } = await index.filters();

  return Object.values(jenis).reduce((sum, count) => sum + count, 0);
};

const searchAny = async (
  index: Pagefind,
  alternatives: readonly string[],
  results: Map<string, PagefindResult>
) => {
  const found = await Promise.all(
    alternatives.map(async (words) => await index.search(asQuery(words)))
  );

  const best = new Map<string, number>();

  for (const { results: ranked } of found) {
    const highest = ranked[0]?.score ?? 1;

    for (const result of ranked) {
      const score = result.score / highest;
      results.set(result.id, result);
      best.set(result.id, Math.max(best.get(result.id) ?? 0, score));
    }
  }

  return best;
};

const isIn = (text: string, { alternatives }: SearchTerm) =>
  alternatives.some((words) => text.includes(words));

const priorOf = (question: string, hit: SearchHit, opening: string) => {
  const year = Number(YEAR.exec(hit.url)?.groups?.year ?? FIRST_YEAR);
  const age = Math.min(1, Math.max(0, (year - FIRST_YEAR) / YEARS));
  const text = withoutPasalHeading(hit.raw_content);
  let prior = JENIS_PRIOR[jenisOf(hit.url)] * (OLDEST + (1 - OLDEST) * age);

  if (opening.includes(DEFINITION_TEXT)) {
    prior *= DEFINITIONS;
  }

  if (!asksPenalty(question) && PENALTY_TEXT.test(text.toLowerCase())) {
    prior *= UNASKED_PENALTY;
  }

  if (asksAmount(question) && !DIGIT.test(text)) {
    prior *= NO_NUMBER;
  }

  return prior;
};

const weigh = (
  question: string,
  hit: SearchHit,
  found: { id: string; matched: number },
  terms: readonly FoundTerm[]
) => {
  const title = wordsOf(hit.meta.title ?? "");
  const text = wordsOf(hit.raw_content);
  const words = [...text, ...title];
  const opening = text.slice(0, OPENING_WORDS).join(" ");
  const total = terms.reduce((sum, term) => sum + term.weight, 0);
  let score = found.matched;
  let covered = 0;

  for (const term of terms) {
    if (term.best.has(found.id)) {
      if (mentions(words, term)) {
        covered += term.weight;
      } else {
        score -= term.weight;
      }
    }

    if (isIn(title.join(" "), term)) {
      score += IN_TITLE * term.weight;
    }

    if (isIn(opening, term)) {
      score += IN_OPENING * term.weight;
    }
  }

  return {
    hit,
    score: score * priorOf(question, hit, opening),
    coverage: covered / total,
  };
};

const cautionOf = (hit: SearchHit) => {
  if (hit.filters.belum_lengkap !== undefined) {
    return "incomplete";
  }

  return AMENDMENTS_UNKNOWN.has(jenisOf(hit.url)) ? "untracked" : undefined;
};

const toAnswer = (
  question: string,
  hit: SearchHit,
  terms: readonly FoundTerm[]
) =>
  ({
    url: hit.url,
    cite: lawCite(hit.url) ?? "",
    label: hit.meta.label ?? "",
    title: hit.meta.title ?? "",
    quote: quoteOf(withoutPasalHeading(hit.raw_content), (part) => {
      const words = wordsOf(part);

      const held = terms.reduce(
        (sum, term) => sum + (mentions(words, term) ? term.weight : 0),
        0
      );

      return asksAmount(question) && !statesAmount(part)
        ? held * PART_WITHOUT_AMOUNT
        : held;
    }),
    caution: cautionOf(hit),
  }) satisfies PasalAnswer;

const matchTerms = async (
  index: Pagefind,
  question: string,
  results: Map<string, PagefindResult>
) => {
  const count = await pasalCount(index);

  return await Promise.all(
    searchTerms(question).map(async (term) => {
      const best = await searchAny(index, term.alternatives, results);

      return { ...term, best, weight: Math.log(1 + count / (best.size + 1)) };
    })
  );
};

const matchPairs = async (index: Pagefind, question: string) =>
  await Promise.all(
    wordPairs(question).map(async (pair) => {
      const { results } = await index.search(`"${pair.join(" ")}"`);

      return { pair, ids: results.map(({ id }) => id) };
    })
  );

const totalsOf = (
  terms: Awaited<ReturnType<typeof matchTerms>>,
  pairs: Awaited<ReturnType<typeof matchPairs>>
) => {
  const totals = new Map<string, number>();
  const weightOf = new Map(terms.map(({ word, weight }) => [word, weight]));

  for (const { best, weight } of terms) {
    for (const [id, score] of best) {
      add(totals, id, weight * (MATCH + (1 - MATCH) * score));
    }
  }

  for (const { pair, ids } of pairs) {
    const weight = Math.min(...pair.map((word) => weightOf.get(word) ?? 0));

    for (const id of ids) {
      if (totals.has(id)) {
        add(totals, id, PAIR * weight);
      }
    }
  }

  return totals;
};

/**
 * The pasal that best match an everyday question, best first; none when even the best holds too few
 * of the question's words. It matches words, not meaning: nothing is written here, and a pasal it
 * returns may still not answer the question (decision 0088).
 */
export const findPasal = async (index: Pagefind, question: string) => {
  const results = new Map<string, PagefindResult>();

  const [terms, pairs] = await Promise.all([
    matchTerms(index, question, results),
    matchPairs(index, question),
  ]);

  const totals = totalsOf(terms, pairs);

  const candidates = [...totals]
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, CANDIDATES_READ)
    .flatMap(([id, matched]) => {
      const result = results.get(id);

      return result === undefined ? [] : [{ id, matched, result }];
    });

  const weighed = await Promise.all(
    candidates.map(async ({ result, ...found }) =>
      weigh(question, await result.data(), found, terms)
    )
  );

  const ranked = weighed.toSorted((a, b) => b.score - a.score);

  return ranked.length === 0 || ranked[0].coverage < MIN_WORD_COVERAGE
    ? []
    : ranked.slice(0, SHOWN).map(({ hit }) => toAnswer(question, hit, terms));
};
