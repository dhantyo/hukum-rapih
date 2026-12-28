import { pasalKey } from "./display.ts";

const LEADING_PASAL = /^\s*pasal\s*/iu;

const bare = (text: string) => pasalKey(text.replace(LEADING_PASAL, ""));

/** Whether a pasal ("27", "Pasal 27A") starts with what was typed ("27", "Pasal 27", "27 a"). */
export const pasalStartsWith = (num: string, typed: string) =>
  bare(num).startsWith(bare(typed));
