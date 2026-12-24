import { copyFile, mkdir, readdir, rename } from "node:fs/promises";
import path from "node:path";

import {
  OVERFLOW_FOLDERS,
  OVERFLOW_SHARDS,
  overflowShard,
} from "../src/server/overflow.ts";

const [client, overflow] = process.argv.slice(2);

if (client === undefined || overflow === undefined) {
  throw new Error("usage: split-assets.ts <client-dir> <overflow-dir>");
}

const shards = Array.from({ length: OVERFLOW_SHARDS }, (_, shard) =>
  path.join(overflow, String(shard))
);

const filesUnder = async (folder: string) => {
  const entries = await readdir(path.join(client, folder), {
    recursive: true,
    withFileTypes: true,
  });

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(client, path.join(entry.parentPath, entry.name))
    );
};

const moveOne = async (relative: string) => {
  const shard = overflowShard(`/${relative.split(path.sep).join("/")}`);

  if (shard === undefined) {
    throw new Error(`not an overflow file: ${relative}`);
  }

  const target = path.join(shards[shard], relative);

  await mkdir(path.dirname(target), { recursive: true });
  await rename(path.join(client, relative), target);

  return shard;
};

const listed = await Promise.all(OVERFLOW_FOLDERS.map(filesUnder));
const files = listed.flat();
const moved = await Promise.all(files.map(moveOne));

await Promise.all(
  shards.map(async (shard) => {
    await mkdir(shard, { recursive: true });
    await copyFile(path.join(client, "_headers"), path.join(shard, "_headers"));
  })
);

const counts = shards.map(
  (_, shard) => moved.filter((found) => found === shard).length
);

console.log(`moved ${counts.join(" + ")} files to ${overflow}`);
