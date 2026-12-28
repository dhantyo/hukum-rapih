# 0107 Law firms by the reader's problem

Date: 2026-12-28

## What

- `/kantor-hukum/` lists the law firms of `data/kantor-hukum/firma.yaml`, with a filter for the problem and one for the province (`?topik=&provinsi=`). It starts with 20 firms. Until a problem is chosen, the page asks for it in everyday words ("PHK, upah, kontrak kerja").
- Each firm is written from its own website, with office contacts only (`docs/sources.md`). The order is alphabetical. The page says that the list is not complete, not a ranking and not a recommendation, that firms charge, and that we do not check an advocate's licence.
- The topics are ours, because firms name their practice areas in different words and mostly in English. Each topic of a firm names the printed area it rests on. The export refuses a topic whose area the firm does not list, and the page shows the area beside the match.
- The chat links to the firms for the topic of the question. The model call that already rewrites the question as searches also names the topic, so there is no extra call. An unknown topic links to the whole list.
- The help card under the answer asks for the province once, for legal aid (decision 0106) and the firms. Where the list has no firm for the topic in that province, the link shows all provinces and says so.
- The model never names a firm. It says that the lists are below the answer.

## What we gave up

- A "top 20": rankings belong to the directories that publish them, and advocates may not advertise (KEAI Pasal 8).
- Even coverage: most of the firms are in Jakarta and work for companies.
