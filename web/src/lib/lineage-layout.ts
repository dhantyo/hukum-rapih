import type {
  LineageEntry,
  LineagePoint,
  LineageRevision,
  LineageRuling,
} from "../server/records/topik.ts";

const YEAR_WIDTH = 32;
const CUT_EMPTY_YEARS_OVER = 10;
const CUT_WIDTH = 40;
const PAD_YEARS = 1;

/** Above a lane: a law's citation and its subject. */
export const LABEL_HEIGHT = 44;

const STEM_TO_FIRST_ROW = 14;
const ROW = 20;
const LANE_GAP = 20;
const ESTIMATED_CHARACTER_WIDTH = 7;
const MOST_CHANGES_OF_A_KIND_SHOWN_IN_A_YEAR = 3;
const LABEL_SPACE = 12;
const BAND_HEAD = 28;
const MIN_TITLE_WIDTH = 72;

/** How far from a law's mark the line of the law it replaced bends into its lane. */
export const BEND = 18;

export interface Cut {
  x: number;
  width: number;
}

export interface Tick {
  x: number;
  year: number;
}

/** A label under a lane: a change to a text, or how a law ended. */
export interface PlacedNote {
  x: number;
  /** Where a Perppu's fork rejoins the lane: the date of the UU that enacted it. */
  rejoinX: number;
  row: number;
  /** The top of its label; its stem runs up from here to the lane. */
  y: number;
  kind: LineageRevision["kind"] | "ended" | "end-unknown" | "struck";
  revision?: LineageRevision;
  /** Changes of one kind in one year, more than are shown one by one; `changed` is the page of the law they change, which lists them. */
  group?: LineageRevision[];
  year?: string;
  changed?: string;
  /** `ended`: the law that revoked it all. */
  by?: LineagePoint;
  /** `struck`: the MK ruling that ended it. */
  ruling?: LineageRuling;
}

type UnplacedNote = Omit<PlacedNote, "row" | "y">;

export interface PlacedLaw {
  entry: LineageEntry;
  x: number;
  lineY: number;
  /** The top of its citation and subject: one label height above its lane, or more when an earlier label in the lane is in the way. */
  labelY: number;
  /** Where its line stops: the law that replaced it, the law that revoked it, the right edge when in force. */
  endX: number;
  /** Where its straight line stops: `BEND` short of `endX` when it bends into another lane. */
  lineEndX: number;
  /** Its line from the day an MK ruling brought it back, after the law the ruling struck down stood in its lane. */
  resumed?: LineageRuling;
  /** The piece of its line that runs to its end: a revived law's line is in two pieces. */
  last: boolean;
  titleWidth: number;
  notes: PlacedNote[];
}

export interface PlacedLane {
  top: number;
  height: number;
  lineY: number;
}

/** The lanes of one level (decision 0067), from `fromLane` up to, not including, `toLane`. */
export interface Band {
  level: LineageEntry["level"];
  top: number;
  height: number;
  fromLane: number;
  toLane: number;
}

export interface Connector {
  /** One of the two laws is outside the topic: drawn paler, as its lane is. */
  outside: boolean;
  fromY: number;
  toX: number;
  toY: number;
}

export interface LineageLayout {
  width: number;
  height: number;
  lanes: PlacedLane[];
  /** None when every law is of one level. */
  bands: Band[];
  laws: PlacedLaw[];
  connectors: Connector[];
  cuts: Cut[];
  ticks: Tick[];
}

const yearOf = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year, month - 1, day) - start) / 86_400_000;

  return year + days / 366;
};

/** Time on one axis, with each long stretch with nothing in it cut down to `CUT_WIDTH`. */
export class TimeScale {
  readonly parts: [number, number][] = [];

  readonly end: number;

  constructor(dates: string[]) {
    const years = [...new Set(dates.map(yearOf))].toSorted((a, b) => a - b);
    let [before] = years;
    let start = before - PAD_YEARS;

    for (const year of years) {
      if (year - before > CUT_EMPTY_YEARS_OVER) {
        this.parts.push([start, before + PAD_YEARS]);
        start = year - PAD_YEARS;
      }

      before = year;
    }

    this.end = before + PAD_YEARS;
    this.parts.push([start, this.end]);
  }

  x(date: string) {
    return this.at(yearOf(date));
  }

  at(year: number) {
    let offset = 0;

    for (const [index, [start, end]] of this.parts.entries()) {
      if (year <= end || index === this.parts.length - 1) {
        return offset + (Math.max(year, start) - start) * YEAR_WIDTH;
      }

      offset += (end - start) * YEAR_WIDTH + CUT_WIDTH;
    }

    return offset;
  }

  get width() {
    return this.at(this.end);
  }

  cuts() {
    return this.parts.slice(0, -1).map(([, end]) => ({
      x: this.at(end),
      width: CUT_WIDTH,
    }));
  }

  /** Every fifth year inside the drawn stretches. */
  ticks() {
    return this.parts.flatMap(([start, end]) => {
      const first = Math.ceil(start / 5) * 5;
      const count = Math.max(0, Math.floor((end - first) / 5) + 1);

      return Array.from({ length: count }, (_, index) => {
        const year = first + index * 5;

        return { x: this.at(year), year };
      });
    });
  }
}

const allDates = (entries: LineageEntry[]) =>
  entries.flatMap((entry) => [
    entry.date,
    ...(entry.end ? [entry.end.date] : []),
    ...(entry.struck ? [entry.struck.date] : []),
    ...entry.revisions.flatMap((revision) => [
      revision.date,
      ...(revision.enacted ? [revision.enacted.date] : []),
    ]),
  ]);

/** The words before the name of the ruling that struck a law down. */
export const STRUCK_LEAD = "dibatalkan oleh ";

/** The words of a note, as `LineageChart` writes them. */
export const noteWords = (
  note: Pick<
    PlacedNote,
    "kind" | "revision" | "by" | "group" | "year" | "ruling"
  >
) => {
  if (note.group) {
    const kind = note.kind === "sebagian" ? "pencabutan sebagian" : "perubahan";

    return `${note.group.length} ${kind} pada ${note.year}`;
  }

  if (note.revision) {
    return note.revision.enacted
      ? `${note.revision.cite} → ${note.revision.enacted.cite}`
      : note.revision.cite;
  }

  if (note.ruling) {
    return `${STRUCK_LEAD}Putusan MK ${note.ruling.putusan}`;
  }

  return note.by
    ? `dicabut oleh ${note.by.cite}`
    : "tanggal akhir tidak tercatat";
};

const placeRows = <Item>(
  items: Item[],
  xOf: (item: Item) => number,
  widthOf: (item: Item) => number
) => {
  const rowEnds: number[] = [];

  return items
    .toSorted((a, b) => xOf(a) - xOf(b))
    .map((item) => {
      const free = rowEnds.findIndex((end) => end <= xOf(item));
      const row = free === -1 ? rowEnds.length : free;
      rowEnds[row] = xOf(item) + widthOf(item) + LABEL_SPACE;

      return { item, row };
    });
};

/** A law's citation as `LineageChart` writes it: a Perppu with the UU that enacted it. */
export const citeWords = (entry: Pick<LineageEntry, "cite" | "enactedAs">) =>
  entry.enactedAs ? `${entry.cite} → ${entry.enactedAs.cite}` : entry.cite;

const estimatedWidth = (words: string) =>
  words.length * ESTIMATED_CHARACTER_WIDTH;

const endOf = (entry: LineageEntry, scale: TimeScale, replacedAt?: number) => {
  if (replacedAt !== undefined) {
    return replacedAt;
  }

  if (entry.struck) {
    return scale.x(entry.struck.date);
  }

  if (entry.inForce) {
    return scale.width;
  }

  return entry.end ? scale.x(entry.end.date) : undefined;
};

const changeNotes = (entry: LineageEntry, scale: TimeScale) => {
  const byKindAndYear = Map.groupBy(
    entry.revisions,
    (revision) => `${revision.kind} ${revision.date.slice(0, 4)}`
  );

  return [...byKindAndYear.values()].flatMap<UnplacedNote>((group) => {
    const [first] = group;

    if (
      first.kind === "perppu" ||
      group.length <= MOST_CHANGES_OF_A_KIND_SHOWN_IN_A_YEAR
    ) {
      return group.map((revision) => ({
        x: scale.x(revision.date),
        rejoinX: scale.x(revision.enacted?.date ?? revision.date),
        kind: revision.kind,
        revision,
      }));
    }

    const x = scale.x(first.date);

    return [
      {
        x,
        rejoinX: x,
        kind: first.kind,
        group,
        year: first.date.slice(0, 4),
        changed: entry.u,
      },
    ];
  });
};

const endNotes = (
  entry: LineageEntry,
  endX: number | undefined,
  replaced: boolean,
  last: number
) => {
  if (replaced || entry.inForce) {
    return [];
  }

  if (entry.struck && endX !== undefined) {
    return [
      { x: endX, rejoinX: endX, kind: "struck", ruling: entry.struck },
    ] satisfies UnplacedNote[];
  }

  if (entry.end && endX !== undefined) {
    return [
      { x: endX, rejoinX: endX, kind: "ended", by: entry.end },
    ] satisfies UnplacedNote[];
  }

  return [
    { x: last, rejoinX: last, kind: "end-unknown" },
  ] satisfies UnplacedNote[];
};

const replacers = (entries: LineageEntry[]) => {
  const inTopic = new Set(
    entries.flatMap((entry) => (entry.inTopic ? [entry.u] : []))
  );

  const leavesTopic = (earlier: string, entry: LineageEntry) =>
    inTopic.has(earlier) && !entry.inTopic ? 1 : 0;

  const revivedFrom = new Map(
    entries.map((entry) => [entry.u, entry.revived?.by.u])
  );

  const by = new Map<string, LineageEntry>();

  for (const entry of entries) {
    for (const earlier of entry.replaces) {
      const known = by.get(earlier);

      if (revivedFrom.get(earlier) === entry.u) {
        continue;
      }

      const better =
        known === undefined ||
        leavesTopic(earlier, entry) < leavesTopic(earlier, known) ||
        (leavesTopic(earlier, entry) === leavesTopic(earlier, known) &&
          entry.date < known.date);

      if (better) {
        by.set(earlier, entry);
      }
    }
  }

  return by;
};

interface LawDraft {
  entry: LineageEntry;
  x: number;
  endX: number | undefined;
  bends: boolean;
  resumed?: LineageRuling;
  last: boolean;
  notes: UnplacedNote[];
}

const draftsOf = (entries: LineageEntry[], scale: TimeScale) => {
  const replacedBy = replacers(entries);

  return entries.flatMap((entry) => {
    const successor = replacedBy.get(entry.u);

    const replacedAt =
      successor === undefined ? undefined : scale.x(successor.date);

    const endX = endOf(entry, scale, replacedAt);
    const changes = changeNotes(entry, scale);
    const x = scale.x(entry.date);

    const whole: LawDraft = {
      entry,
      x,
      endX,
      bends: successor !== undefined && successor.lane !== entry.lane,
      last: true,
      notes: [
        ...changes,
        ...endNotes(
          entry,
          endX,
          successor !== undefined,
          Math.max(x, ...changes.map((c) => c.rejoinX))
        ),
      ],
    };

    return entry.revived
      ? splitAtRevival(whole, entry.revived, scale)
      : [whole];
  });
};

const splitAtRevival = (
  whole: LawDraft,
  revived: NonNullable<LineageEntry["revived"]>,
  scale: TimeScale
) => {
  const stoodInAt = scale.x(revived.by.date);
  const backAt = scale.x(revived.ruling.date);
  const before = whole.notes.filter((note) => note.x < backAt);
  const after = whole.notes.filter((note) => note.x >= backAt);

  return [
    { ...whole, endX: stoodInAt, bends: false, last: false, notes: before },
    { ...whole, x: backAt, resumed: revived.ruling, notes: after },
  ] satisfies LawDraft[];
};

const placeLaw = (
  draft: LawDraft,
  lineY: number,
  label: { tier: number; next: number },
  notes: PlacedNote[]
) => {
  const endX =
    draft.endX ?? Math.max(draft.x, ...draft.notes.map((note) => note.rejoinX));

  return {
    entry: draft.entry,
    x: draft.x,
    lineY,
    labelY: lineY - (label.tier + 1) * LABEL_HEIGHT,
    endX,
    lineEndX: draft.bends ? endX - BEND : endX,
    resumed: draft.resumed,
    last: draft.last,
    titleWidth: Math.max(
      MIN_TITLE_WIDTH,
      estimatedWidth(citeWords(draft.entry)),
      label.next - draft.x - LABEL_SPACE
    ),
    notes,
  } satisfies PlacedLaw;
};

const placeLane = (inLane: LawDraft[], top: number, rightEdge: number) => {
  const tiers = placeRows(
    inLane,
    (draft) => draft.x,
    (draft) => Math.max(MIN_TITLE_WIDTH, estimatedWidth(citeWords(draft.entry)))
  );

  const notes = placeRows(
    inLane.flatMap((draft) =>
      draft.notes.map((note) => ({ note, owner: draft.entry }))
    ),
    ({ note }) => note.x,
    ({ note }) => estimatedWidth(noteWords(note))
  );

  const tierCount = Math.max(1, ...tiers.map(({ row }) => row + 1));
  const rowCount = Math.max(0, ...notes.map(({ row }) => row + 1));
  const lineY = top + tierCount * LABEL_HEIGHT;
  const below = rowCount > 0 ? STEM_TO_FIRST_ROW + rowCount * ROW : 0;

  const laws = tiers.map(({ item: draft, row: tier }) => {
    const later = tiers.flatMap((other) =>
      other.row === tier && other.item.x > draft.x ? [other.item.x] : []
    );

    const own = notes.flatMap(({ item, row }) =>
      item.owner === draft.entry
        ? [{ ...item.note, row, y: lineY + STEM_TO_FIRST_ROW + row * ROW }]
        : []
    );

    return placeLaw(
      draft,
      lineY,
      { tier, next: Math.min(rightEdge + LABEL_SPACE, ...later) },
      own
    );
  });

  return {
    lane: { top, height: lineY - top + below + LANE_GAP, lineY },
    laws,
  };
};

const connectorsOf = (laws: PlacedLaw[]) => {
  const at = new Map(laws.map((law) => [law.entry.u, law]));

  return laws.flatMap((law) =>
    law.entry.replaces.flatMap((href) => {
      const earlier = at.get(href);

      return earlier === undefined || earlier.lineY === law.lineY
        ? []
        : [
            {
              outside: !(earlier.entry.inTopic && law.entry.inTopic),
              fromY: earlier.lineY,
              toX: law.x,
              toY: law.lineY,
            },
          ];
    })
  );
};

const levelsOf = (entries: LineageEntry[]) => {
  const levels: LineageEntry["level"][] = [];

  for (const entry of entries) {
    levels[entry.lane] = entry.level;
  }

  return levels;
};

const closeBands = (
  opened: Omit<Band, "height" | "toLane">[],
  laneCount: number,
  bottom: number
) =>
  opened.map((band, index) => {
    const next = opened.at(index + 1);

    return {
      ...band,
      height: (next?.top ?? bottom) - band.top,
      toLane: next?.fromLane ?? laneCount,
    } satisfies Band;
  });

/**
 * Laws on lanes over time (decision 0065): each lane as tall as the rows of labels under it needs.
 * When the laws are of more than one level, each level's lanes are a band under a heading.
 */
export const layoutLineage = (entries: LineageEntry[]) => {
  const scale = new TimeScale(allDates(entries));
  const drafts = draftsOf(entries, scale);
  const levels = levelsOf(entries);
  const banded = new Set(levels).size > 1;
  const lanes: PlacedLane[] = [];
  const bands: Omit<Band, "height" | "toLane">[] = [];
  const laws: PlacedLaw[] = [];
  let top = 0;

  for (const [index, level] of levels.entries()) {
    if (banded && levels[index - 1] !== level) {
      bands.push({ level, top, fromLane: index });
      top += BAND_HEAD;
    }

    const placed = placeLane(
      drafts.filter((draft) => draft.entry.lane === index),
      top,
      scale.width
    );

    lanes.push(placed.lane);
    laws.push(...placed.laws);
    top += placed.lane.height;
  }

  return {
    width: scale.width,
    height: top,
    lanes,
    bands: closeBands(bands, levels.length, top),
    laws,
    connectors: connectorsOf(laws),
    cuts: scale.cuts(),
    ticks: scale.ticks(),
  } satisfies LineageLayout;
};
