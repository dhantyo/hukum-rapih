# 0088 A question page that quotes pasal and writes nothing

Date: 2026-12-26 · Prototype, not decided for the site; change by Claude

Builds on [0020](0020-search-in-the-browser.md) (search in the browser) and [0040](0040-web-shows-the-text-as-published.md) (text as published).

## What

- `/tanya/` takes an everyday question and shows up to three pasal that match its words, quoted as
  published, each with a link to the pasal. No language model is used and no sentence is generated.
- **Only pasal in force, in their current wording.** `/peraturan/` searches each law's own text, so it finds
  UU 1/1974 Pasal 7 by its wording of 1974. The question page has its own Pagefind index
  (`pipeline/src/hukum_rapih/corpus/ask.py`), built from the same current texts as the RAG passages
  (`current_texts` in `corpus/rag.py`): merged text where there is one, no repealed law, no amending law.
- **A pasal that may be out of date says so before its text**: a text that lacks a known change (UU 8/1983
  Pasal 7 still prints a PPN rate from before UU 7/2021), and every PP and Perpres, whose amendments
  the corpus does not follow.
- **Finding nothing is an answer.** When the best pasal holds too few of the question's words, the page
  says that nothing was found and names what the corpus does not have.
- The search runs in the browser (`web/src/lib/pasal-answers.ts`), so a question is not sent to a server.

## How well it works

`web/scripts/ask-eval.ts` asks the questions in `web/fixtures/ask/questions.json`. The rules were tuned on
the `practice` questions; the `blind` ones were written before and run only after. On 2026-12-26 the
right pasal was among the three shown for 13 of 16 practice questions and **7 of 16 blind ones**, and first
for 6 and 3. It found nothing for 3 of 4 and 2 of 4 questions the corpus cannot answer. The set is small
and its expected pasal were picked by Claude, not by a lawyer.

Matching words is therefore not reliable enough for the public. It misses a question in other words than
the law's ("beristri lebih dari satu", "berapa lama presiden menjabat"). Search by meaning over the RAG
passages is the next thing to measure, with new blind questions: these have now been seen.

## What we gave up

- The export indexes about 118,000 more records and the site ships about 2,600 more files, in the
  overflow Workers ([0076](0076-pp-pages-and-overflow-workers.md)).
