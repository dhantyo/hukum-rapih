import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Match, Show, Switch } from "solid-js";

import {
  BEND,
  LABEL_HEIGHT,
  layoutLineage,
  noteWords,
  rulingLead,
} from "../lib/lineage-layout.ts";
import type {
  Band,
  LineageLayout,
  PlacedLaw,
  PlacedNote,
} from "../lib/lineage-layout.ts";
import type { LineageEntry } from "../server/records/topik.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { ScrollRow } from "./scroll-row.tsx";

const RIGHT_ROOM_FOR_LABELS = 88;
const AXIS = 28;

const PERPPU_FORK_DEPTH = 8;
const DOT = 4;

const styles = stylex.create({
  chart: { fontSize: size.xs, lineHeight: 1.35, position: "relative" },
  svg: { overflow: "visible", position: "absolute", left: 0, top: 0 },
  cut: { fill: color.backgroundSubtle },
  tick: { stroke: color.line },
  line: { fill: "none", stroke: color.lineStrong, strokeWidth: 2 },
  inForce: { stroke: color.text, strokeWidth: 3 },
  outside: { opacity: 0.45 },
  stem: { stroke: color.lineStrong, strokeWidth: 1 },
  partial: { strokeDasharray: "3 3" },
  paused: { strokeDasharray: "1 4", strokeWidth: 2 },
  dot: { fill: color.lineStrong },
  dotInForce: { fill: color.text },
  label: { position: "absolute", whiteSpace: "nowrap" },
  cite: { fontWeight: 600 },
  title: {
    overflow: "hidden",
    color: color.textMuted,
    display: "block",
    textOverflow: "ellipsis",
  },
  muted: { color: color.textMuted },
  band: {
    position: "absolute",
    borderTopColor: color.line,
    borderTopStyle: "solid",
    borderTopWidth: 1,
    left: 0,
    width: "100%",
  },
  bandName: {
    margin: 0,
    backgroundColor: color.background,
    color: color.textMuted,
    display: "inline-block",
    fontSize: size.xs,
    fontWeight: 600,
    paddingBlockStart: space.s1,
    paddingInlineEnd: space.s2,
    position: "sticky",
    left: 0,
  },
  year: {
    color: color.textMuted,
    position: "absolute",
    translate: "-50% 0",
  },
  legend: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.xs,
    marginBlockStart: space.s2,
  },
});

const forkPath = (note: PlacedNote, lineY: number) => {
  const below = lineY + PERPPU_FORK_DEPTH;

  return `M ${note.x} ${lineY} Q ${note.x} ${below} ${note.x + PERPPU_FORK_DEPTH} ${below} L ${note.rejoinX - PERPPU_FORK_DEPTH} ${below} Q ${note.rejoinX} ${below} ${note.rejoinX} ${lineY}`;
};

const bendPath = (fromY: number, toX: number, toY: number) => {
  const start = toX - BEND;

  return `M ${start} ${fromY} C ${toX - BEND / 2} ${fromY} ${toX - BEND / 2} ${toY} ${toX} ${toY}`;
};

const ENDING_KINDS = new Set<PlacedNote["kind"]>(["ended", "struck"]);

const LawLine = (props: { law: PlacedLaw }) => {
  const pieces = () => {
    const { x, lineEndX, pause } = props.law;

    return pause
      ? [
          { from: x, to: pause.fromX, paused: false },
          { from: pause.fromX, to: pause.toX, paused: true },
          { from: pause.toX, to: lineEndX, paused: false },
        ]
      : [{ from: x, to: lineEndX, paused: false }];
  };

  return (
    <For each={pieces()}>
      {(piece) => (
        <line
          class={css(
            styles.line,
            props.law.entry.inForce && styles.inForce,
            piece.paused && styles.paused
          )}
          x1={piece.from}
          x2={piece.to}
          y1={props.law.lineY}
          y2={props.law.lineY}
        />
      )}
    </For>
  );
};

const LawStrokes = (props: { law: PlacedLaw }) => (
  <g class={css(!props.law.entry.inTopic && styles.outside)}>
    <LawLine law={props.law} />
    <Show when={props.law.notes.some((note) => ENDING_KINDS.has(note.kind))}>
      <line
        class={css(styles.line)}
        x1={props.law.endX}
        x2={props.law.endX}
        y1={props.law.lineY - 6}
        y2={props.law.lineY + 6}
      />
    </Show>
    <For each={props.law.notes}>
      {(note) => (
        <>
          <Show when={note.rejoinX - note.x > PERPPU_FORK_DEPTH * 2}>
            <path
              class={css(styles.line)}
              d={forkPath(note, props.law.lineY)}
            />
          </Show>
          <line
            class={css(styles.stem, note.kind === "sebagian" && styles.partial)}
            x1={note.x}
            x2={note.x}
            y1={props.law.lineY}
            y2={note.y + 4}
          />
        </>
      )}
    </For>
    <Show when={props.law.lineY - props.law.labelY > LABEL_HEIGHT}>
      <line
        class={css(styles.stem)}
        x1={props.law.x}
        x2={props.law.x}
        y1={props.law.labelY + LABEL_HEIGHT - 6}
        y2={props.law.lineY}
      />
    </Show>
    <circle
      class={css(styles.dot, props.law.entry.inForce && styles.dotInForce)}
      cx={props.law.x}
      cy={props.law.lineY}
      r={DOT}
    />
  </g>
);

const Lines = (props: { layout: LineageLayout; width: number }) => (
  <svg
    aria-hidden="true"
    class={css(styles.svg)}
    height={props.layout.height + AXIS}
    width={props.width}
  >
    <For each={props.layout.cuts}>
      {(cut) => (
        <rect
          class={css(styles.cut)}
          height={props.layout.height}
          width={cut.width}
          x={cut.x}
          y={0}
        />
      )}
    </For>
    <For each={props.layout.ticks}>
      {(tick) => (
        <line
          class={css(styles.tick)}
          x1={tick.x}
          x2={tick.x}
          y1={props.layout.height}
          y2={props.layout.height + 4}
        />
      )}
    </For>
    <For each={props.layout.connectors}>
      {(connector) => (
        <path
          class={css(styles.line, connector.outside && styles.outside)}
          d={bendPath(connector.fromY, connector.toX, connector.toY)}
        />
      )}
    </For>
    <For each={props.layout.laws}>{(law) => <LawStrokes law={law} />}</For>
  </svg>
);

const kindWords: Record<PlacedNote["kind"], string> = {
  perubahan: "Perubahan: ",
  perppu: "Perppu: ",
  sebagian: "Pencabutan sebagian: ",
  ended: "",
  "end-unknown": "",
  struck: "",
  revived: "",
};

const Note = (props: { note: PlacedNote }) => (
  <div
    class={css(styles.label)}
    style={{
      left: `${props.note.x + DOT}px`,
      top: `${props.note.y}px`,
    }}
  >
    <span class={css(accessibility.visuallyHidden)}>
      {kindWords[props.note.kind]}
    </span>
    <Switch
      fallback={<span class={css(styles.muted)}>{noteWords(props.note)}</span>}
    >
      <Match keyed when={props.note.revision}>
        {(revision) => (
          <>
            <a class={css(linkStyles.base)} href={revision.u}>
              {revision.cite}
            </a>
            <Show keyed when={revision.enacted}>
              {(enacted) => (
                <>
                  {" → "}
                  <a class={css(linkStyles.base)} href={enacted.u}>
                    {enacted.cite}
                  </a>
                </>
              )}
            </Show>
          </>
        )}
      </Match>
      <Match keyed when={props.note.group}>
        {(group) => (
          <a
            class={css(linkStyles.base)}
            href={props.note.changed}
            title={group.map((revision) => revision.cite).join(", ")}
          >
            {noteWords(props.note)}
          </a>
        )}
      </Match>
      <Match keyed when={props.note.ruling}>
        {(ruling) => (
          <>
            {rulingLead(props.note.kind)}
            <a class={css(linkStyles.base)} href={ruling.url}>
              {`Putusan MK ${ruling.putusan}`}
            </a>
            <span class={css(accessibility.visuallyHidden)}>
              {`, ${ruling.dateLabel}`}
            </span>
          </>
        )}
      </Match>
      <Match keyed when={props.note.by}>
        {(by) => (
          <>
            {"dicabut oleh "}
            <a class={css(linkStyles.base)} href={by.u}>
              {by.cite}
            </a>
          </>
        )}
      </Match>
    </Switch>
  </div>
);

const Law = (props: { law: PlacedLaw; citeOf: (href: string) => string }) => (
  <div class={css(!props.law.entry.inTopic && styles.outside)}>
    <div
      class={css(styles.label)}
      style={{
        left: `${props.law.x - DOT}px`,
        top: `${props.law.labelY + 2}px`,
        width: `${props.law.titleWidth}px`,
      }}
    >
      <a class={css(linkStyles.base, styles.cite)} href={props.law.entry.u}>
        {props.law.entry.cite}
      </a>
      <Show keyed when={props.law.entry.enactedAs}>
        {(enacted) => (
          <>
            {" → "}
            <a class={css(linkStyles.base, styles.cite)} href={enacted.u}>
              {enacted.cite}
            </a>
          </>
        )}
      </Show>
      <span class={css(accessibility.visuallyHidden)}>
        {`, ${props.law.entry.dateLabel}`}
        <Show when={!props.law.entry.inTopic}>{", di luar topik ini"}</Show>
        <Show when={props.law.entry.replaces.length > 0}>
          {`, menggantikan ${props.law.entry.replaces.map(props.citeOf).join(", ")}`}
        </Show>
      </span>
      <span class={css(styles.title)} title={props.law.entry.title}>
        {props.law.entry.title}
      </span>
    </div>
    <Show when={props.law.entry.inForce}>
      <div
        class={css(styles.label)}
        style={{
          left: `${props.law.endX + DOT * 2}px`,
          top: `${props.law.lineY - 9}px`,
        }}
      >
        Berlaku
      </div>
    </Show>
    <For each={props.law.notes}>{(note) => <Note note={note} />}</For>
  </div>
);

const levelNames: Record<Band["level"], string> = {
  a: "Undang-Undang Dasar 1945",
  b: "Ketetapan MPR",
  c: "Undang-Undang/Perppu",
  d: "Peraturan Pemerintah",
  e: "Peraturan Presiden",
  f: "Peraturan Daerah Provinsi",
  g: "Peraturan Daerah Kabupaten/Kota",
};

const BandHeading = (props: { band: Band }) => (
  <div class={css(styles.band)} style={{ top: `${props.band.top}px` }}>
    <h3 class={css(styles.bandName)}>{levelNames[props.band.level]}</h3>
  </div>
);

/**
 * A topic's laws on lanes over time (decision 0065): a law's line runs from its date until the law
 * that replaced it, bending into that law's lane, or to the right edge while it is in force. Its
 * changes hang under the line; a Perppu forks under it and rejoins at the UU that enacted it.
 * The topic's own lines are on top and run straight; laws one replacement outside the topic are
 * paler (decision 0066). Laws of more than one level sit in bands, one per level of UU 12/2011
 * Pasal 7 ayat (1), the highest on top (decision 0067). An MK ruling on a whole law ends its line;
 * a law it revived runs on, dotted while it was not in force (decision 0069). Lines are drawn in an SVG; every label is
 * a link in the page, lane by lane.
 */
export const LineageChart = (props: { entries: LineageEntry[] }) => {
  const layout = createMemo(() => layoutLineage(props.entries));

  const laws = createMemo(() =>
    layout().laws.toSorted((a, b) => a.entry.lane - b.entry.lane || a.x - b.x)
  );

  const width = createMemo(() =>
    Math.max(
      layout().width + RIGHT_ROOM_FOR_LABELS,
      ...layout().laws.map((law) => law.x + law.titleWidth + DOT)
    )
  );

  const cites = createMemo(
    () => new Map(props.entries.map((entry) => [entry.u, entry.cite]))
  );

  const citeOf = (href: string) => cites().get(href) ?? href;

  const lawsIn = (band: Band) =>
    laws().filter(
      (law) => law.entry.lane >= band.fromLane && law.entry.lane < band.toLane
    );

  return (
    <>
      <ScrollRow
        label="Riwayat pengaturan"
        minWidth={`${width()}px`}
        startAtEnd
      >
        <div
          class={css(styles.chart)}
          style={{ height: `${layout().height + AXIS}px` }}
        >
          <Lines layout={layout()} width={width()} />
          <Show
            fallback={
              <For each={laws()}>
                {(law) => <Law citeOf={citeOf} law={law} />}
              </For>
            }
            when={layout().bands.length > 0}
          >
            <For each={layout().bands}>
              {(band) => (
                <>
                  <BandHeading band={band} />
                  <For each={lawsIn(band)}>
                    {(law) => <Law citeOf={citeOf} law={law} />}
                  </For>
                </>
              )}
            </For>
          </Show>
          <For each={layout().ticks}>
            {(tick) => (
              <span
                aria-hidden="true"
                class={css(styles.year)}
                style={{
                  left: `${tick.x}px`,
                  top: `${layout().height + 6}px`,
                }}
              >
                {tick.year}
              </span>
            )}
          </For>
        </div>
      </ScrollRow>
      <p class={css(styles.legend)}>
        Garis tebal: masih berlaku. Garis yang berbelok: diganti oleh peraturan
        di lajur lain. Garis putus-putus: pencabutan sebagian. Lengkung di bawah
        garis: Perppu, sampai ditetapkan dengan UU. Bidang abu-abu: rentang
        tahun tanpa peraturan, dipersingkat.
        <Show when={props.entries.some((entry) => entry.revived !== null)}>
          {
            " Garis titik-titik: tidak berlaku, sampai putusan MK memberlakukannya kembali."
          }
        </Show>
        <Show when={props.entries.some((entry) => !entry.inTopic)}>
          {
            " Pucat: peraturan di luar topik ini yang menggantikan atau digantikan peraturan topik ini."
          }
        </Show>
      </p>
    </>
  );
};
