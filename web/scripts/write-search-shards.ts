import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { catalog } from "../src/lib/catalog-record.ts";
import { parseRecord } from "../src/lib/parse-record.ts";
import { searchMatches, tokensOf } from "../src/lib/search-matches.ts";
import {
  buildShards,
  keysOfPrefix,
  mergeShards,
  queryPrefixes,
  shardFile,
} from "../src/lib/search-shards.ts";

const DATA = path.join(import.meta.dirname, "..", "public", "data");

const releases = readdirSync(DATA);

if (releases.length !== 1) {
  throw new Error(`public/data holds ${releases.length} releases, expected 1`);
}

const folder = path.join(DATA, releases[0]);

const whole = parseRecord(
  catalog,
  readFileSync(path.join(folder, "law-catalog.json"), "utf-8"),
  "law catalog"
);

const shards = buildShards(whole);
const keys = [...shards.keys()].toSorted();
const out = path.join(folder, "search");

mkdirSync(out, { recursive: true });

let bytes = 0;

for (const [key, part] of shards) {
  const text = JSON.stringify(part);
  bytes += text.length;
  writeFileSync(path.join(out, shardFile(key)), text);
}

writeFileSync(path.join(out, "keys.json"), JSON.stringify(keys));

console.log(`${keys.length} search shards, ${(bytes / 1024).toFixed(0)} KiB`);

if (process.argv.includes("--check")) {
  const answer = (query: string) =>
    searchMatches(
      query,
      mergeShards(
        queryPrefixes(query)
          .flatMap((prefix) => keysOfPrefix(prefix, keys))
          .flatMap((key) => shards.get(key) ?? [])
      )
    );

  const queries = new Set<string>();

  for (const law of whole.laws) {
    queries.add(law.c);
    queries.add(`pasal 5 ${law.c}`);

    for (const token of tokensOf(`${law.c} ${law.t} ${law.s ?? ""}`)) {
      queries.add(token);
    }
  }

  for (const group of whole.koleksi) {
    queries.add(`pasal 27 ${group.name}`);
    queries.add(group.name);
    queries.add(group.t);
  }

  for (const query of queries) {
    assert.deepStrictEqual(answer(query), searchMatches(query, whole), query);
  }

  console.log(`${queries.size} queries answer the same over the shards`);
}
