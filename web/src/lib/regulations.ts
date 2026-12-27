import type {
  DraftListing,
  LawOverview,
  LawRow,
} from "../server/records/listings.ts";
import type { Catalog, LawCatalogEntry } from "./catalog-record.ts";
import { isGone, JENIS, stageLabel } from "./labels.ts";
import { isLawHref, jenisOf } from "./paths.ts";
import type { RegulationsSearch, SiteJenis } from "./schemas.ts";
import { isPresent } from "./text.ts";

export const PAGE_SIZE = 50;
export const PERATURAN_PATH = "/peraturan/";
export const BILLS_URL = "/peraturan/?jenis=ruu";

/** The kinds of law the list can show, in the order shown; Perppu and the UUD go by their citation word. */
export const REGULATION_JENIS = [
  { value: "uu", label: JENIS.uu.label },
  { value: "pp", label: JENIS.pp.label },
  { value: "perpres", label: JENIS.perpres.label },
  { value: "perppu", label: JENIS.perppu.cite },
  { value: "uud", label: JENIS.uud.cite },
  { value: "uud-perubahan", label: JENIS["uud-perubahan"].cite },
  { value: "ruu", label: "RUU" },
] as const satisfies readonly { value: SiteJenis | "ruu"; label: string }[];

export const REGULATION_STATUSES = [
  { value: "berlaku", label: "Berlaku" },
  { value: "tidak_berlaku", label: "Tidak berlaku" },
  { value: "ruu", label: "Sedang dibahas" },
] as const;

export interface RegulationItem {
  u: string;
  jenis: SiteJenis | "ruu";
  title: string;
  short: string | null;
  cite: string;
  year: number;
  number: string;
  statusKey: string | null;
  statusLabel: string | null;
  date: string | null;
  stageText: string | null;
  changed: number;
  amends: readonly string[];
  hasText: boolean;
}

type RegulationFilters = Pick<RegulationsSearch, "jenis" | "tahun" | "status">;

const STATUS_LABELS = new Map([
  ["berlaku", "Berlaku"],
  ["diubah", "Diubah"],
  ["dicabut", "Dicabut"],
  ["tidak_berlaku", "Tidak berlaku"],
]);

const DRAFT_STATUS_KEY = "ruu";
const BILL_CITE = "RUU";
const DRAFT_STATUS_LABEL = "Sedang dibahas";
const YEAR = /(?<!\d)\d{4}(?!\d)/u;
const CITE_NUMBER_YEAR = /(?<number>\S+)\/(?<year>\d{4})$/u;
const LEADING_INTEGER = /^\d+/u;

const yearOf = (date: string | undefined) => {
  const found = date === undefined ? null : YEAR.exec(date);

  return found === null ? 0 : Number(found[0]);
};

const toLawItem = (row: LawRow) => {
  const fromCite = CITE_NUMBER_YEAR.exec(row.cite)?.groups;

  const year =
    fromCite === undefined
      ? yearOf(row.date ?? undefined)
      : Number(fromCite.year);

  return {
    u: row.u,
    jenis: jenisOf(row.u),
    title: row.title,
    short: row.short,
    cite: row.cite,
    year,
    number: fromCite?.number ?? "",
    statusKey: row.status?.key ?? null,
    statusLabel: row.status?.label ?? null,
    date: row.date,
    stageText: null,
    changed: row.changed,
    amends: row.amends,
    hasText: row.hasText,
  } satisfies RegulationItem;
};

const toDraftItem = (draft: DraftListing) =>
  ({
    u: `/ruu/${draft.slug}/`,
    jenis: "ruu",
    title: draft.name,
    short: null,
    cite: BILL_CITE,
    year: yearOf(draft.last?.date),
    number: "",
    statusKey: DRAFT_STATUS_KEY,
    statusLabel: DRAFT_STATUS_LABEL,
    date: draft.last?.date ?? null,
    stageText: draft.last
      ? (draft.last.note ?? stageLabel(draft.last.stage))
      : null,
    changed: 0,
    amends: [],
    hasText: draft.versions > 0,
  }) satisfies RegulationItem;

const toCatalogItem = (
  law: LawCatalogEntry,
  byId: ReadonlyMap<string, LawCatalogEntry>,
  recent: ReadonlyMap<string, LawRow>
) => {
  const statusKey = isPresent(law.st) ? law.st : null;
  const row = recent.get(law.u);

  return {
    u: law.u,
    jenis: jenisOf(law.u),
    title: isPresent(law.t) ? law.t : law.c,
    short: isPresent(law.s) ? law.s : null,
    cite: law.c,
    year: law.y,
    number: law.n,
    statusKey,
    statusLabel:
      statusKey === null ? null : (STATUS_LABELS.get(statusKey) ?? statusKey),
    date: row?.date ?? null,
    stageText: null,
    changed: law.k,
    amends: law.m.map((id) => byId.get(id)?.c ?? id),
    hasText: row?.hasText ?? true,
  } satisfies RegulationItem;
};

const leadingInteger = (number: string) => {
  const digits = LEADING_INTEGER.exec(number);

  return digits === null ? Number.NaN : Number(digits[0]);
};

const compareNumbers = (a: string, b: string) => {
  const first = leadingInteger(a);
  const second = leadingInteger(b);

  if (Number.isNaN(first) || Number.isNaN(second)) {
    return Number(Number.isNaN(first)) - Number(Number.isNaN(second));
  }

  return second - first;
};

const compareItems = (a: RegulationItem, b: RegulationItem) =>
  b.year - a.year ||
  Number(b.jenis === "ruu") - Number(a.jenis === "ruu") ||
  compareNumbers(a.number, b.number) ||
  b.cite.localeCompare(a.cite);

export const buildInitialItems = (
  overview: LawOverview,
  drafts: readonly DraftListing[]
) =>
  [...overview.recent.map(toLawItem), ...drafts.map(toDraftItem)].toSorted(
    compareItems
  );

/** Every law page of the catalog plus the bills; Perppu have no page and catalog bills are
 * replaced by the richer draft listings. */
export const buildCatalogItems = (
  catalog: Catalog,
  drafts: readonly DraftListing[],
  recent: readonly LawRow[] = []
) => {
  const byId = new Map(catalog.laws.map((law) => [law.id, law]));
  const recentByPath = new Map(recent.map((row) => [row.u, row]));

  const laws = catalog.laws
    .filter((law) => isLawHref(law.u))
    .map((law) => toCatalogItem(law, byId, recentByPath));

  return [...laws, ...drafts.map(toDraftItem)].toSorted(compareItems);
};

/** Every law page and bill of the catalog, for a search that has only the catalog to read. */
export const buildSearchItems = (catalog: Catalog) => [
  ...buildCatalogItems(catalog, []),
  ...catalog.laws
    .filter((law) => law.c === BILL_CITE)
    .map(
      (bill) =>
        ({
          u: bill.u,
          jenis: "ruu",
          title: bill.t,
          short: bill.s,
          cite: bill.c,
          year: bill.y,
          number: bill.n,
          statusKey: DRAFT_STATUS_KEY,
          statusLabel: DRAFT_STATUS_LABEL,
          date: null,
          stageText: null,
          changed: bill.k,
          amends: [],
          hasText: true,
        }) satisfies RegulationItem
    ),
];

const matchesStatus = (item: RegulationItem, status: string) => {
  switch (status) {
    case "berlaku": {
      return item.statusKey === "berlaku";
    }

    case "tidak_berlaku": {
      return isGone(item.statusKey);
    }

    case "ruu": {
      return item.jenis === "ruu";
    }

    default: {
      return true;
    }
  }
};

export const filterRegulations = (
  items: readonly RegulationItem[],
  filters: RegulationFilters
) =>
  items.filter(
    (item) =>
      (filters.jenis === "" || item.jenis === filters.jenis) &&
      (filters.tahun === "" ||
        (item.year > 0 && String(item.year) === filters.tahun)) &&
      matchesStatus(item, filters.status)
  );

export const availableYears = (items: readonly RegulationItem[]) =>
  [...new Set(items.map((item) => item.year))]
    .filter((year) => year > 0)
    .toSorted((a, b) => b - a);

/** How many items each jenis has under the other filters, so a kind of law tells what choosing it gives; "" is every kind. */
export const countByJenis = (
  items: readonly RegulationItem[],
  filters: RegulationFilters
) => {
  const narrowed = filterRegulations(items, { ...filters, jenis: "" });
  const counts = new Map<string, number>([["", narrowed.length]]);

  for (const { jenis } of narrowed) {
    counts.set(jenis, (counts.get(jenis) ?? 0) + 1);
  }

  return counts;
};

/** Sorted items split where the year changes; year 0 is an item without one. */
export const groupByYear = <Item extends { year: number }>(
  items: readonly Item[]
) => {
  const groups: { year: number; items: Item[] }[] = [];

  for (const item of items) {
    const last = groups.at(-1);

    if (last?.year === item.year) {
      last.items.push(item);
    } else {
      groups.push({ year: item.year, items: [item] });
    }
  }

  return groups;
};

export const paginateRegulations = (
  items: readonly RegulationItem[],
  page: number,
  pageSize = PAGE_SIZE
) => {
  const total = items.length;

  if (total === 0) {
    return { items: [], page: 1, pageCount: 1, total: 0, start: 0, end: 0 };
  }

  const pageCount = Math.ceil(total / pageSize);
  const wanted = Number.isFinite(page) ? Math.trunc(page) : 1;
  const safePage = Math.min(Math.max(1, wanted), pageCount);
  const offset = (safePage - 1) * pageSize;
  const shown = items.slice(offset, offset + pageSize);

  return {
    items: shown,
    page: safePage,
    pageCount,
    total,
    start: offset + 1,
    end: offset + shown.length,
  };
};

export const regulationsUrl = (filters: Partial<RegulationsSearch>) => {
  const params = new URLSearchParams();

  if (isPresent(filters.q)) {
    params.set("q", filters.q);
  }

  if (isPresent(filters.jenis)) {
    params.set("jenis", filters.jenis);
  }

  if (isPresent(filters.tahun)) {
    params.set("tahun", filters.tahun);
  }

  if (isPresent(filters.status)) {
    params.set("status", filters.status);
  }

  if (filters.halaman !== undefined && filters.halaman > 1) {
    params.set("halaman", String(filters.halaman));
  }

  const query = params.toString();

  return query === "" ? PERATURAN_PATH : `${PERATURAN_PATH}?${query}`;
};
