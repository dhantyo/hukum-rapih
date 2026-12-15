import * as stylex from "@stylexjs/stylex";
import { For, Match, Show, Switch } from "solid-js";

import { markOf } from "../lib/compared-pasal.ts";
import type {
  CompareCell,
  CompareLine,
  ComparedPasal,
  Mark,
  Piece,
} from "../lib/compared-pasal.ts";
import { STATUS, TAGS } from "../lib/labels.ts";
import { isPresent } from "../lib/text.ts";
import { changes } from "../styles/changes.ts";
import { slidingColumn } from "../styles/column-slide.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { pairColumns } from "../styles/pair-columns.stylex.ts";
import { reading } from "../styles/reading.ts";
import { color, font, media, size, space } from "../styles/tokens.stylex.ts";

const WIDE = "@media (min-width: 961px)";
const FITS = "@container (min-width: 42rem)";

const styles = stylex.create({
  ins: { color: color.ok },
  del: { color: color.delText },
  mod: { color: color.warn },
  legend: {
    margin: 0,
    gap: `${space.s1} ${space.s4}`,
    color: color.textMuted,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.xs,
    justifyContent: "center",
    marginBlockStart: space.s2,
  },
  legendItem: { gap: space.s1, alignItems: "center", display: "inline-flex" },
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
    marginBlock: `${space.s2} ${space.s4}`,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    containerType: "inline-size",
    fontSize: { default: "inherit", [media.tablet]: size.base },
    paddingBlockStart: space.s3,
  },
  flush: { marginBlock: 0, borderBlockStartWidth: 0, paddingBlockStart: 0 },
  note: {
    margin: 0,
    color: color.textMuted,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockEnd: space.s2,
  },
  pair: {
    columnGap: space.s6,
    display: "none",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  },
  pairFits: {
    display: {
      [WIDE]: { [FITS]: "grid", default: "none" },
      default: "none",
    },
  },
  pairAlways: { display: "grid" },
  merged: {
    display: {
      [WIDE]: { [FITS]: "none", default: "block" },
      default: "block",
    },
    marginBlockEnd: `calc(-1 * ${space.s2})`,
  },
  pairScrolling: {
    columnGap: pairColumns.gap,
    gridTemplateColumns: pairColumns.grid,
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
  added: { margin: 0 },
  addedHeading: {
    margin: 0,
    fontFamily: font.ui,
    fontSize: size.md,
    marginBlockEnd: space.s1,
    marginBlockStart: space.s5,
  },
});

const markPaths = {
  ins: "M8 5.2v5.6M5.2 8h5.6",
  del: "M5.2 8h5.6",
} as const;

const markLabels = { ins: "disisipkan", del: "dihapus", mod: "diubah" };

export const MarkIcon = (props: { kind: Mark }) => (
  <svg
    class={css(styles[props.kind])}
    viewBox="0 0 16 16"
    width="14"
    height="14"
    role="img"
    aria-label={markLabels[props.kind]}
  >
    <rect
      x="2.5"
      y="2.5"
      width="11"
      height="11"
      rx="2"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
    />
    <Show
      when={props.kind !== "mod"}
      fallback={
        <rect x="6" y="6" width="4" height="4" rx="0.8" fill="currentColor" />
      }
    >
      <path
        d={markPaths[props.kind === "ins" ? "ins" : "del"]}
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
      />
    </Show>
  </svg>
);

/** What the marks in a comparison mean: the pasal marks of the contents and the text marks. */
export const Legend = () => (
  <p class={css(styles.legend)}>
    <span class={css(styles.legendItem)}>
      <MarkIcon kind="ins" />
      pasal disisipkan
    </span>
    <span class={css(styles.legendItem)}>
      <MarkIcon kind="del" />
      dihapus
    </span>
    <span class={css(styles.legendItem)}>
      <MarkIcon kind="mod" />
      diubah
    </span>
    <span class={css(styles.legendItem)}>
      <ins class={css(changes.ins)}>disisipkan</ins>{" "}
      <del class={css(changes.del)}>dihapus</del>{" "}
      <mark class={css(styles.modText)}>diubah</mark>{" "}
      <span class={css(styles.gap)}>tidak ada padanan</span>
    </span>
  </p>
);

const PieceText = (props: { piece: Piece }) => (
  <Switch
    fallback={
      <mark
        class={css(
          styles.modText,
          props.piece.kind === "mod" &&
            props.piece.side === "old" &&
            styles.oldSide
        )}
      >
        {props.piece.value}
      </mark>
    }
  >
    <Match when={props.piece.kind === "same"}>{props.piece.value}</Match>
    <Match when={props.piece.kind === "ins"}>
      <ins class={css(changes.ins)}>{props.piece.value}</ins>
    </Match>
    <Match when={props.piece.kind === "del"}>
      <del class={css(changes.del)}>{props.piece.value}</del>
    </Match>
    <Match when={props.piece.kind === "repealed"}>
      <span class={css(styles.repealed)}>{props.piece.value}</span>
    </Match>
    <Match when={props.piece.kind === "gap"}>
      <span class={css(styles.gap)}>tidak ada padanan</span>
    </Match>
  </Switch>
);

const indentStyle = (indent: number) => {
  if (indent <= 0) {
    return null;
  }

  return [styles.indent1, styles.indent2, styles.indent3, styles.indent4][
    Math.min(indent, 4) - 1
  ];
};

const Line = (props: {
  line: CompareLine;
  column?: 0 | 1;
  side: "left" | "right" | "one";
}) => (
  <p
    class={css(
      styles.cell,
      props.column === 0 && styles.firstColumn,
      props.column === 1 && styles.secondColumn,
      indentStyle(props.line.indent),
      props.column !== undefined && slidingColumn(props.column)
    )}
    data-cmp-column={props.column}
    data-side={props.side}
    data-kind={props.line.kind}
  >
    <span class={css(styles.number)}>
      <Show when={props.line.renumbered === true} fallback={props.line.num}>
        <del class={css(changes.del)}>{props.line.num}</del>
      </Show>
    </span>
    <span>
      <For each={props.line.pieces}>
        {(piece) => <PieceText piece={piece} />}
      </For>
      <Show when={props.line.ref} keyed>
        {(ref) => (
          <span class={css(styles.ref)}>
            ≈{" "}
            <a
              class={css(linkStyles.base, styles.refLink)}
              href={`#pasal-${ref.anchor}`}
              target="_self"
            >
              {ref.label}
            </a>{" "}
            ({ref.version})
          </span>
        )}
      </Show>
    </span>
  </p>
);

export const isLabelled = (row: ComparedPasal) =>
  row.cells.some((cell) => cell.label !== undefined);

const RowHead = (props: { row: ComparedPasal }) => (
  <p class={css(styles.head)}>
    <Show when={markOf(props.row.status)}>
      {(kind) => <MarkIcon kind={kind()} />}
    </Show>
    <span class={css(props.row.status === "same" && styles.statusPlain)}>
      {STATUS[props.row.status]}
    </span>
    <Show when={props.row.renumbered === true}>
      <span class={css(styles.tag)}>{TAGS.renumbered.label}</span>
    </Show>
    <Show when={props.row.moved === true}>
      <span class={css(styles.tag)}>{TAGS.moved.label}</span>
    </Show>
    <Show when={props.row.weak === true}>
      <span class={css(styles.tag)} title={TAGS.weak.hint}>
        {TAGS.weak.label}
      </span>
    </Show>
  </p>
);

const CellHeading = (props: { cell: CompareCell; column: 0 | 1 }) => (
  <Show when={props.cell.label} keyed>
    {(label) => (
      <h4
        class={css(
          styles.heading,
          props.column === 0 ? styles.firstColumn : styles.secondColumn,
          slidingColumn(props.column)
        )}
        data-cmp-column={props.column}
      >
        <Show when={props.cell.renumbered === true} fallback={label}>
          <del class={css(changes.del)}>{label}</del>
        </Show>
      </h4>
    )}
  </Show>
);

const MergedHeading = (props: { row: ComparedPasal }) => {
  const struck = () => props.row.cells.find((cell) => cell.renumbered === true);

  const current = () =>
    props.row.cells.find(
      (cell) => cell.renumbered !== true && isPresent(cell.label)
    );

  return (
    <h4 class={css(styles.heading)}>
      <Show when={struck()?.label} keyed>
        {(label) => (
          <>
            <del class={css(changes.del)}>{label}</del>{" "}
          </>
        )}
      </Show>
      {current()?.label}
    </h4>
  );
};

const Pair = (props: { row: ComparedPasal; fits: boolean }) => (
  <div
    class={css(
      styles.pair,
      props.fits ? styles.pairFits : [styles.pairAlways, styles.pairScrolling]
    )}
  >
    <CellHeading cell={props.row.cells[0]} column={0} />
    <CellHeading cell={props.row.cells[1]} column={1} />
    <For each={props.row.cells[0].lines}>
      {(line, index) => (
        <>
          <Line line={line} column={0} side="left" />
          <Show when={props.row.cells[1].lines[index()]}>
            {(other) => <Line line={other()} column={1} side="right" />}
          </Show>
        </>
      )}
    </For>
  </div>
);

/**
 * One pasal across the two compared versions: side by side with their lines level (paired by
 * number), or as one merged run where the container is too narrow for two. `fits` is true
 * inside the reading view, where the container decides; false in a row of columns that scrolls
 * sideways, which always shows both columns. A pasal the record names (a bill's) also shows what
 * happened to it, its tags and what each version calls it.
 */
export const PasalBlock = (props: { row: ComparedPasal; fits: boolean }) => (
  <div
    class={css(
      styles.block,
      !props.fits && styles.flush,
      !props.fits && reading.law
    )}
    data-cmp-block
    data-mark={props.row.status}
  >
    <Show when={isLabelled(props.row)}>
      <RowHead row={props.row} />
    </Show>
    <Show when={isPresent(props.row.note)}>
      <p class={css(styles.note)}>{props.row.note}</p>
    </Show>
    <Pair row={props.row} fits={props.fits} />
    <Show when={props.fits}>
      <div class={css(styles.merged)}>
        <Show when={isLabelled(props.row)}>
          <MergedHeading row={props.row} />
        </Show>
        <For each={props.row.merged}>
          {(line) => <Line line={line} side="one" />}
        </For>
      </div>
    </Show>
  </div>
);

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

/** A changed pasal the text does not have, placed after the pasal before it. */
export const AddedPasal = (props: { row: ComparedPasal }) => (
  <section
    id={`cmp-pasal-${props.row.key}`}
    data-num={props.row.num}
    data-compared
    class={css(styles.added)}
  >
    <h3 class={css(styles.addedHeading)}>Pasal {props.row.num}</h3>
    <PasalBlock row={props.row} fits />
  </section>
);
