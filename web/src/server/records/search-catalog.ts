import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import type { Shard } from "../../lib/search-shards.ts";
import {
  keysOfPrefix,
  mergeShards,
  needsKeyList,
  queryPrefixes,
  shard,
  shardFile,
} from "../../lib/search-shards.ts";
import { isPresent } from "../../lib/text.ts";

export interface Assets {
  fetch: (request: Request) => Promise<Response>;
}

declare module "@solidjs/web" {
  interface RequestEventLocals {
    /** The static assets of this build; the Worker passes its binding. */
    assets?: Assets;
  }
}

const NOT_FOUND = 404;

const release = () => {
  const id: string = import.meta.env.CORPUS_RELEASE;

  if (!isPresent(id)) {
    throw new Error("This build does not know its corpus release");
  }

  return id;
};

const keyList = v.array(v.string());

const MAX_KEPT = 200;

const memo = <T>() => {
  const kept = new Map<string, Promise<T>>();

  return async (name: string, read: () => Promise<T>) => {
    const known = kept.get(name);

    if (known !== undefined) {
      return await known;
    }

    if (kept.size >= MAX_KEPT) {
      kept.clear();
    }

    const reading = read();
    kept.set(name, reading);

    try {
      return await reading;
    } catch (error) {
      kept.delete(name);
      throw error;
    }
  };
};

const keptShards = memo<Shard | null>();
const keptKeys = memo<string[] | null>();

const readFile = async (
  request: Request,
  assets: Assets | undefined,
  name: string
) => {
  const path = `/data/${release()}/search/${name}`;

  const response = await (assets ?? globalThis).fetch(
    new Request(new URL(path, request.url))
  );

  if (response.status === NOT_FOUND) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }

  return await response.text();
};

const readRecord = async <T extends v.GenericSchema>(
  schema: T,
  request: Request,
  assets: Assets | undefined,
  name: string
) => {
  const text = await readFile(request, assets, name);

  return text === null ? null : parseRecord(schema, text, name);
};

/**
 * The part of the catalog a search needs (`queryPrefixes`), as a catalog `searchMatches` can
 * search, so a request reads a few kilobytes instead of the whole catalog (`docs/search.md`).
 */
export const readSearchCatalog = async (
  query: string,
  request: Request,
  assets: Assets | undefined
) => {
  const prefixes = queryPrefixes(query);

  const known = needsKeyList(prefixes)
    ? ((await keptKeys(
        "keys.json",
        async () => await readRecord(keyList, request, assets, "keys.json")
      )) ?? [])
    : [];

  const keys = [
    ...new Set(prefixes.flatMap((prefix) => keysOfPrefix(prefix, known))),
  ];

  const parts = await Promise.all(
    keys.map(
      async (key) =>
        await keptShards(
          key,
          async () => await readRecord(shard, request, assets, shardFile(key))
        )
    )
  );

  return mergeShards(parts.filter((part) => part !== null));
};
