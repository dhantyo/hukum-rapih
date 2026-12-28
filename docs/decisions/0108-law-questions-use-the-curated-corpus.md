# 0108 Law questions use the curated corpus

Date: 2026-12-26

## What

- The RAG source is the repository's existing `data/` corpus and pipeline exports. No new crawler or upstream source is added.
- `corpus/rag.py` reuses the reader-aligned segments in `corpus/search.py`; amended laws use their latest consolidated text, and standalone amending laws remain separate.
- Cloudflare Workers AI supplies multilingual BGE-M3 embeddings and answer generation; Cloudflare Vectorize stores one current index. The chat answers only while the R2 `rag-active-release` marker names the active release, which keeps answers aligned with the active corpus.
- Indexing runs in `rag-index.yml` after every deploy (2026-12-27; at first only by hand, which left the chat off after each deploy that changed the corpus). It sends only passages whose fingerprint (embedded text, metadata and model) differs from the state file `rag-index-state.txt` in R2, and deletes removed ones. Vectors carry no release id, so a new release does not touch the unchanged ones.
- Before it touches the index, a run takes the marker away and saves a state that marks every vector it is about to write or delete as unsure. A run that stops halfway leaves the chat off, and the next run redoes those vectors.
- Each passage is embedded under its citation, the law's name with its subject, and its pasal: a piece of a long pasal names none of them.
- A law cited by number is also searched on its own, through the `law` metadata filter, because embeddings tell numbers apart poorly. Laws in force go ahead of revoked ones, about a third of the passages.
- Answers come from `@cf/openai/gpt-oss-120b` (2026-12-27). `@cf/aisingapore/gemma-sea-lion-v4-27b-it` was tried first, at about the same price, and misread passages: it gave the first-hour overtime rate for eight hours, and a tax rate for foreign branches as the general one. `@cf/meta/llama-3.1-8b-instruct-fast` was no longer in Cloudflare's catalogue.
- The same model first rewrites the question as searches in legal terms, because everyday words ("karyawan kontrak") find the wrong pasal. Its wording varies between runs, so a short fixed list adds the terms that must not be missed.
- The searches take turns instead of being merged by rank: merging put special cases that match every search ahead of the general rule. A pasal that several found ones refer to goes first.
- A passage of a long pasal ends where an ayat ends when it can (2026-12-28): UU 11/2008 Pasal 45 ayat (4) was cut between the offence and its penalty, so answers on online defamation left the penalty out.
- PP 35/2021 stays in force only where it does not conflict with UU 27/2026 (its Pasal 310). The records do not say this pasal by pasal, so a short fixed list in `rag.ts` names the pair, and the newer law is searched and read first (2026-12-28: a dismissal after three warnings was given the PP's half severance, not the law's full one).
- The chat is a symbol in the corner of every page, not only the home page, so a reader can open a source and go on with the conversation. The conversation is kept in the open page and stored nowhere.
- Answers are grounded in retrieved passages and link to their law and section. This is informational search, not legal advice. The Worker limits request size and applies an approximate per-IP rate limit.
- The chat guides people without legal training (2026-12-27): a plain answer first, then the rule, then steps, and one question back with replies to choose from when a missing fact would change the answer. Steps come only from the passages; general advice such as going to the police is left out unless a passage supports it.
- Where regional rules usually apply (parking, waste, street selling), the answer says that they differ by region and that Perda are not in the corpus (2026-12-27), so a reader does not take a national rule, or "not found", for the whole answer.
- The chat has round corners, filled round buttons and a soft shadow (2026-12-27), unlike the square look of decision 0061, which stays for the rest of the site: readers know these shapes from other chat apps. The colours are the same.

## What we gave up

- A chat that is always on: it is off from a deploy that changes the corpus until the changed passages are indexed. Answering from the index during an update would mix two releases.
- Crawling legal websites from the chat or indexing an unreviewed external corpus: ingestion stays in the existing pipeline and follows its source and quality checks.
- Local end-to-end simulation of AI and Vectorize: Cloudflare does not provide a local Vectorize simulator, and no remote indexing or deployment is part of development validation.
