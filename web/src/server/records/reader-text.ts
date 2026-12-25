import * as v from "valibot";

/** Words of a `p` that cite another law or pasal, and the page they open. */
export interface TextLink {
  text: string;
  href: string;
}

/** One element of a law text in the shape the reader shows: `tag` is the Akoma Ntoso element
 * (chapter, article, paragraph, point, p, ...), or `quote` for the wording an amending law
 * quotes. */
export interface AknNode {
  tag: string;
  eId?: string;
  num?: string;
  heading?: string;
  /** for a `p` */
  text?: string;
  /** for a `p`: its citations, in the order they stand in `text` */
  links?: TextLink[];
  /** for a `th` or `td` over more than one row or column */
  rowspan?: number;
  colspan?: number;
  children: AknNode[];
}

const optionalText = v.optional(v.string());

const optionalSpan = v.optional(v.pipe(v.number(), v.integer(), v.minValue(2)));

const node: v.GenericSchema<AknNode> = v.object({
  tag: v.string(),
  eId: optionalText,
  num: optionalText,
  heading: optionalText,
  text: optionalText,
  links: v.optional(v.array(v.object({ text: v.string(), href: v.string() }))),
  rowspan: optionalSpan,
  colspan: optionalSpan,
  children: v.array(v.lazy(() => node)),
});

const nodes = v.array(node);

/** A list of nodes checked without being rebuilt, as `readerText` (a Lampiran runs to MBs). */
export const readerNodes = v.custom<AknNode[]>(
  (input) => v.is(nodes, input),
  "Invalid reader nodes"
);

const text = v.object({
  preface: nodes,
  preamble: nodes,
  body: nodes,
  conclusions: nodes,
  penjelasan: nodes,
  anchors: v.record(
    v.string(),
    v.pipe(v.string(), v.regex(/^pasal-[a-z0-9]+$/u))
  ),
});

export type ReaderText = v.InferOutput<typeof text>;

export const readerText = v.custom<ReaderText>(
  (input) => v.is(text, input),
  "Invalid reader text"
);
