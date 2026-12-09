import * as v from "valibot";

/** How a stretch of text differs between two versions: kept, inserted, deleted or reworded. */
export type Change = "same" | "ins" | "del" | "mod";

const PUBLISHED = {
  sama: "same",
  baru: "ins",
  dihapus: "del",
  berubah: "mod",
} as const satisfies Record<string, Change>;

/** A status word of the published comparison records, read once, here, as a `Change`. */
export const publishedChange = v.pipe(
  v.picklist(["sama", "berubah", "baru", "dihapus"]),
  v.transform((word) => PUBLISHED[word])
);
