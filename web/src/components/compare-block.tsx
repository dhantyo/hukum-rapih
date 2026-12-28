import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import Minus from "~icons/ph/minus-bold";
import Pencil from "~icons/ph/pencil-simple-bold";
import Plus from "~icons/ph/plus-bold";

import { markOf } from "../lib/compared-pasal.ts";
import type {
  CompareCell,
  CompareLine,
  ComparedPasal,
  LineRef,
  Mark,
  Piece,
} from "../lib/compared-pasal.ts";
import { STATUS, TAGS } from "../lib/labels.ts";
import { isPresent } from "../lib/text.ts";
import { changes } from "../styles/changes.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { pairColumns } from "../styles/pair-columns.stylex.ts";
import { reading } from "../styles/reading.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  ins: { color: color.ok },
  del: { color: color.delText },
  mod: { color: color.warn },
  legend: {
    margin: 0,
    padding: 0,
    gap: space.s2,
    listStyle: "none",
    display: "flex",
    flexWrap: "wrap",
  },
  chip: {
    borderRadius: size.radius,
    gap: space.s2,
    paddingBlock: space.s1,
    paddingInline: space.s3,
    alignItems: "center",
    display: "inline-flex",
    fontVariantNumeric: "tabular-nums",
    fontWeight: 600,
  },
  chipIns: { backgroundColor: color.insBackground, color: color.insText },
  chipDel: { backgroundColor: color.delBackground, color: color.delText },
  chipMod: { backgroundColor: color.modBackground, color: color.modText },
  modText: {
    backgroundColor: color.modBackground,
    color: color.modText,
  },
  oldSide: { textDecoration: "line-through" },
  gap: {
    paddingInline: space.s1,
    backgroundColor: color.backgroundSubtle,
    color: color.textMuted,
    fontStyle: "italic",
  },
  repealed: { color: color.gone, fontStyle: "italic" },
  block: {
    marginBlock: 0,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 0,
    containerType: "inline-size",
    fontSize: { default: "inherit", [media.tablet]: size.base },
    paddingBlockStart: 0,
  },
  note: {
    margin: 0,
    color: color.textMuted,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockEnd: space.s2,
  },
  pair: {
    columnGap: pairColumns.gap,
    display: "grid",
    gridTemplateColumns: pairColumns.grid,
    position: "relative",
    "::before": {
      blockSize: "100%",
      borderInlineStartColor: color.line,
      borderInlineStartStyle: "solid",
      borderInlineStartWidth: 1,
      content: '""',
      insetBlockStart: 0,
      insetInlineStart: "50%",
      position: "absolute",
    },
  },
  cell: {
    margin: 0,
    alignSelf: "start",
    columnGap: space.s1,
    display: "grid",
    gridTemplateColumns: {
      default: `${size.hang} minmax(0, 1fr)`,
      [media.phone]: `${size.hangSm} minmax(0, 1fr)`,
    },
    lineHeight: 1.65,
    marginBlockEnd: space.s2,
  },
  number: { fontVariantNumeric: "tabular-nums" },
  firstColumn: { gridColumn: 1 },
  secondColumn: { gridColumn: 2 },
  indent1: {
    paddingInlineStart: {
      default: size.hang,
      [media.phone]: size.hangSm,
    },
  },
  indent2: {
    paddingInlineStart: {
      default: `calc(2 * ${size.hang})`,
      [media.phone]: `calc(2 * ${size.hangSm})`,
    },
  },
  indent3: {
    paddingInlineStart: {
      default: `calc(3 * ${size.hang})`,
      [media.phone]: `calc(3 * ${size.hangSm})`,
    },
  },
  indent4: {
    paddingInlineStart: {
      default: `calc(4 * ${size.hang})`,
      [media.phone]: `calc(4 * ${size.hangSm})`,
    },
  },
  head: {
    margin: 0,
    alignItems: "center",
    columnGap: space.s3,
    display: "flex",
    flexWrap: "wrap",
    fontFamily: font.ui,
    fontSize: size.sm,
    fontWeight: 600,
    marginBlockEnd: space.s2,
  },
  statusPlain: { color: color.textMuted },
  tag: { color: color.textMuted, fontWeight: 400 },
  heading: {
    margin: 0,
    fontFamily: font.ui,
    fontSize: size.base,
    marginBlockEnd: space.s2,
  },
  ref: {
    color: color.textMuted,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginInlineStart: space.s2,
  },
  refLink: { color: "inherit" },
  quiet: {
    display: {
      default: "block",
      [stylex.when.ancestor(":is([data-cmp-only-on])", onlyChanged)]: "none",
    },
  },
  chapter: {
    marginBlock: `${space.s6} ${space.s1}`,
    paddingBlock: space.s2,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    color: color.textMuted,
    fontFamily: font.ui,
    fontSize: size.xs,
    fontWeight: 600,
    letterSpacing: "0.04em",
  },
});

const MARKS = {
  ins: { icon: Plus, style: styles.ins, label: "baru" },
  del: { icon: Minus, style: styles.del, label: "dihapus" },
  mod: { icon: Pencil, style: styles.mod, label: "diubah" },
} as const;

const markIcon = (kind: Mark) => {
  const { icon: Icon, label } = MARKS[kind];
  const iconClass = css(MARKS[kind].style);

  return <Icon class={iconClass} width="14" height="14" aria-label={label} />;
};

/** The mark of an inserted, deleted or reworded pasal (the contents, the legend). */
export const MarkIcon = (props: { kind: Mark }) => (
  <Show when={props.kind} keyed>
    {(kind) => markIcon(kind)}
  </Show>
);

const CHIPS = [
  { kind: "mod", icon: Pencil, tint: styles.chipMod, word: "diubah" },
  { kind: "ins", icon: Plus, tint: styles.chipIns, word: "baru" },
  { kind: "del", icon: Minus, tint: styles.chipDel, word: "dihapus" },
] as const;

/**
 * What a comparison found and what its colours mean, in one line: a chip for each kind of change,
 * in the tint the text uses, with its mark and how many pasal it touched.
 */
export const Legend = (props: { counts: Record<Mark, number> }) => (
  <ul class={css(styles.legend)}>
    <For each={CHIPS}>
      {({ kind, icon: Icon, tint, word }) => (
        <li class={css(styles.chip, tint)}>
          <Icon width="16" height="16" aria-hidden="true" />
          <span>
            {props.counts[kind]} pasal {word}
          </span>
        </li>
      )}
    </For>
  </ul>
);

// WARNING: a comparison holds thousands of rows, lines and pieces and none changes once built, so they are plain elements with every value read before the JSX: a <Show> or <Switch> per piece, and a property read in JSX, which the compiler wraps in its own computation, took most of the first render (UU 4/2009 and perampasan-aset at 4x CPU).
const INS = css(changes.ins);
const DEL = css(changes.del);
const REPEALED = css(styles.repealed);
const GAP = css(styles.gap);
const NUMBER = css(styles.number);
const REF = css(styles.ref);
const REF_LINK = css(linkStyles.base, styles.refLink);
const HEAD = css(styles.head);
const TAG = css(styles.tag);
const NOTE = css(styles.note);
const PAIR = css(styles.pair);
const BLOCK = css(styles.block, reading.law);

const plainPiece = {
  same: (value: string) => value,
  ins: (value: string) => <ins class={INS}>{value}</ins>,
  del: (value: string) => <del class={DEL}>{value}</del>,
  repealed: (value: string) => <span class={REPEALED}>{value}</span>,
  gap: () => <span class={GAP}>tidak ada di versi ini</span>,
};

const modPiece = (value: string, old: boolean) => {
  const modClass = css(styles.modText, old && styles.oldSide);

  return <mark class={modClass}>{value}</mark>;
};

const pieceText = (piece: Piece) =>
  piece.kind === "mod"
    ? modPiece(piece.value, piece.side === "old")
    : plainPiece[piece.kind](piece.value);

const indentStyle = (indent: number) => {
  if (indent <= 0) {
    return null;
  }

  return [styles.indent1, styles.indent2, styles.indent3, styles.indent4][
    Math.min(indent, 4) - 1
  ];
};

const lineRef = (ref: LineRef) => {
  const { anchor, label, version } = ref;
  const href = `#pasal-${anchor}`;

  return (
    <span class={REF}>
      ≈{" "}
      <a class={REF_LINK} href={href} target="_self">
        {label}
      </a>{" "}
      ({version})
    </span>
  );
};

const struck = (text: string | undefined, renumbered: boolean | undefined) =>
  renumbered === true ? <del class={DEL}>{text}</del> : text;

const lineText = (line: CompareLine, column: 0 | 1) => {
  const cellClass = css(
    styles.cell,
    column === 0 ? styles.firstColumn : styles.secondColumn,
    indentStyle(line.indent)
  );

  const side = column === 0 ? "left" : "right";
  const { kind } = line;
  const num = struck(line.num, line.renumbered);
  const pieces = line.pieces.map(pieceText);
  const ref = line.ref === undefined ? undefined : lineRef(line.ref);

  return (
    <p class={cellClass} data-side={side} data-kind={kind}>
      <span class={NUMBER}>{num}</span>
      <span>
        {pieces}
        {ref}
      </span>
    </p>
  );
};

export const isLabelled = (row: ComparedPasal) =>
  row.cells.some((cell) => cell.label !== undefined);

const tagOf = (tag: { label: string; hint?: string }) => {
  const { label, hint } = tag;

  return (
    <span class={TAG} title={hint}>
      {label}
    </span>
  );
};

const rowHead = (row: ComparedPasal) => {
  const kind = markOf(row.status);
  const icon = kind === undefined ? undefined : markIcon(kind);
  const statusClass = css(row.status === "same" && styles.statusPlain);
  const status = STATUS[row.status];

  const tags = [
    row.renumbered === true ? tagOf(TAGS.renumbered) : undefined,
    row.moved === true ? tagOf(TAGS.moved) : undefined,
    row.weak === true ? tagOf(TAGS.weak) : undefined,
  ];

  return (
    <p class={HEAD}>
      {icon}
      <span class={statusClass}>{status}</span>
      {tags}
    </p>
  );
};

const headingText = (cell: CompareCell, label: string, column: 0 | 1) => {
  const headingClass = css(
    styles.heading,
    column === 0 ? styles.firstColumn : styles.secondColumn
  );

  const text = struck(label, cell.renumbered);

  return <h4 class={headingClass}>{text}</h4>;
};

const cellHeading = (cell: CompareCell, column: 0 | 1) =>
  cell.label === undefined ? undefined : headingText(cell, cell.label, column);

const pairedLines = (row: ComparedPasal) =>
  row.cells[0].lines.flatMap((line, index) => {
    const other = row.cells[1].lines[index];

    return other === undefined
      ? [lineText(line, 0)]
      : [lineText(line, 0), lineText(other, 1)];
  });

/**
 * One pasal across the two compared versions: side by side with their lines level (paired by
 * number), in a row of columns that scrolls sideways. A pasal the record names (a bill's) also
 * shows what happened to it, its tags and what each version calls it. Built once, as plain
 * elements: a row is drawn again only as a new row.
 */
export const pasalBlock = (row: ComparedPasal) => {
  const mark = row.status;
  const head = isLabelled(row) ? rowHead(row) : undefined;
  const noteText = row.note;
  const note = isPresent(noteText) ? <p class={NOTE}>{noteText}</p> : undefined;
  const headings = [cellHeading(row.cells[0], 0), cellHeading(row.cells[1], 1)];
  const lines = pairedLines(row);

  return (
    <div class={BLOCK} data-cmp-block data-mark={mark}>
      {head}
      {note}
      <div class={PAIR}>
        {headings}
        {lines}
      </div>
    </div>
  );
};

/** The BAB the pasal after it opens, as a divider in the list of pasal; the contents link to its `id`. */
export const ChapterDivider = (props: {
  id: string;
  title: string;
  heading?: string;
  /** None of its pasal changed: hidden with them by "Yang berubah saja". */
  quiet?: boolean;
}) => (
  <div
    id={props.id}
    class={css(styles.chapter, props.quiet === true && styles.quiet)}
  >
    {props.title}
    {props.heading === undefined ? "" : ` ${props.heading}`}
  </div>
);
