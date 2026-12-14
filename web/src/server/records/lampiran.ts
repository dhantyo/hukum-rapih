import * as v from "valibot";

import { parseRecord } from "../../lib/parse-record.ts";
import { lawPath, picturePath } from "../../lib/schemas.ts";
import { readActiveReleaseText } from "../corpus.ts";
import { readerNodes } from "./reader-text.ts";

const lampiran = v.object({
  path: lawPath,
  number: v.number(),
  page: v.number(),
  pages: v.number(),
  cite: v.string(),
  year: v.number(),
  subject: v.string(),
  pdf: v.optional(v.string()),
  missing: v.boolean(),
  pictures: v.optional(
    v.array(
      v.object({
        src: picturePath,
        page: v.number(),
        width: v.number(),
        height: v.number(),
      })
    )
  ),
  names: v.array(v.string()),
  nodes: readerNodes,
});

export type LampiranRecord = v.InferOutput<typeof lampiran>;

export const readLampiran = async (
  path: string,
  number: string,
  page: string
) => {
  const key = `laws${path}lampiran/${number}/${page === "1" ? "" : `${page}/`}index.json`;
  const text = await readActiveReleaseText(key);

  if (text === null) {
    return null;
  }

  const record = parseRecord(lampiran, text, `Lampiran at ${key}`);

  if (
    record.path !== path ||
    String(record.number) !== number ||
    String(record.page) !== page
  ) {
    throw new Error(`Invalid published Lampiran at ${key}`);
  }

  return record;
};
