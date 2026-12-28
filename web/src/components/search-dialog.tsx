import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Command,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/solid/command";
import type { ListAnnouncement } from "@ui-sdk/solid/command";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/solid/dialog";
import {
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
  untrack,
} from "solid-js";
import * as v from "valibot";
import ArrowRight from "~icons/ph/arrow-right";
import ArrowSquareOut from "~icons/ph/arrow-square-out";
import ClockCounterClockwise from "~icons/ph/clock-counter-clockwise";
import MagnifyingGlass from "~icons/ph/magnifying-glass";
import X from "~icons/ph/x";

import { useHydrated } from "../lib/after-hydration.ts";
import type { Catalog } from "../lib/catalog-record.ts";
import { placeOver } from "../lib/dialog-place.ts";
import { queryOf, slashed } from "../lib/paths.ts";
import { topicsQuery } from "../lib/queries.ts";
import { quickMatches } from "../lib/quick-search.ts";
import {
  buildSearchItems,
  PERATURAN_PATH,
  regulationsUrl,
} from "../lib/regulations.ts";
import type { RegulationItem } from "../lib/regulations.ts";
import { focusNextResults } from "../lib/results-focus.ts";
import { regulationsSearch } from "../lib/schemas.ts";
import type { RegulationsSearch } from "../lib/schemas.ts";
import { loadCatalog, prefetchSearch } from "../lib/search-data.ts";
import {
  forgetSearches,
  readSearches,
  rememberSearch,
} from "../lib/search-history.ts";
import type { PastSearch } from "../lib/search-history.ts";
import type { SearchArticle } from "../lib/search-matches.ts";
import { matchTopics } from "../lib/topic-index.ts";
import type { TopicEntry, TopicIndex } from "../server/records/topik.ts";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { MatchedText } from "./marked-text.tsx";
import { StatusLabel } from "./status-label.tsx";

const SEARCH_SHORTCUT = "mod+k";
const ICON = "1.25rem";
const TOPIC_LIMIT = 2;
const TOPICS_PATH = "/topik/";

// WARNING: keep in step with `media.phone` in `src/styles/tokens.stylex.ts`.
const PHONE = "(max-width: 640px)";
const HIGHLIGHTED = ":is([data-highlighted])";

const styles = stylex.create({
  trigger: {
    gap: space.s2,
    alignItems: "center",
    color: color.textMuted,
    cursor: "pointer",
    display: "flex",
    inlineSize: "100%",
    textAlign: "start",
  },
  triggerText: {
    overflow: "hidden",
    flexGrow: 1,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  current: { color: color.text },
  pasal: { display: { default: "inline", [media.smallPhone]: "none" } },
  words: { display: { default: "inline", [media.phone]: "none" } },
  keys: {
    borderColor: color.line,
    borderStyle: "solid",
    borderWidth: 1,
    paddingInline: space.s1,
    display: { default: "inline", [media.tablet]: "none" },
    flexShrink: 0,
    fontSize: size.xs,
    whiteSpace: "nowrap",
  },
  icon: { blockSize: ICON, flexShrink: 0, inlineSize: ICON },
  backdrop: { inset: 0, backgroundColor: color.scrim, position: "fixed" },
  dialog: {
    margin: 0,
    padding: 0,
    borderColor: color.lineStrong,
    borderStyle: "solid",
    borderWidth: { default: 1, [media.phone]: 0 },
    insetInline: 0,
    marginInline: "auto",
    overflow: "hidden",
    backgroundColor: color.background,
    blockSize: { default: "fit-content", [media.phone]: "100dvh" },
    boxSizing: "border-box",
    color: color.text,
    fontFamily: "inherit",
    fontSize: size.base,
    inlineSize: {
      default: `min(40rem, calc(100vw - ${space.s6}))`,
      [media.phone]: "100%",
    },
    insetBlockEnd: "auto",
    insetBlockStart: { default: "12vh", [media.phone]: 0 },
    maxBlockSize: { default: "84vh", [media.phone]: "none" },
    maxInlineSize: "none",
    position: "fixed",
  },
  command: {
    blockSize: { default: "auto", [media.phone]: "100%" },
    display: "flex",
    flexDirection: "column",
    maxBlockSize: "inherit",
  },
  head: {
    alignItems: "center",
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    color: color.textMuted,
    columnGap: space.s3,
    display: "flex",
    flexShrink: 0,
    paddingInlineStart: space.s4,
  },
  input: {
    font: "inherit",
    padding: 0,
    borderStyle: "none",
    outline: "none",
    paddingBlock: space.s4,
    backgroundColor: "transparent",
    color: color.text,
    flexGrow: 1,
    fontSize: { default: size.lg, [media.phone]: size.base },
    minInlineSize: 0,
    textOverflow: "ellipsis",
    "::placeholder": { color: color.textMuted },
  },
  close: {
    padding: 0,
    borderStyle: "none",
    placeItems: "center",
    backgroundColor: "transparent",
    blockSize: size.tap,
    color: { default: color.textMuted, ":hover": color.text },
    cursor: "pointer",
    display: "grid",
    flexShrink: 0,
    inlineSize: size.tap,
    marginInlineEnd: space.s2,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -3 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  list: {
    overscrollBehavior: "contain",
    paddingBlock: space.s2,
    flexGrow: 1,
    minBlockSize: 0,
    overflowY: "auto",
  },
  groupLabel: {
    paddingBlock: `${space.s3} ${space.s1}`,
    paddingInline: space.s4,
    color: color.textMuted,
    fontSize: size.xs,
    fontWeight: 600,
  },
  item: {
    paddingBlock: space.s2,
    paddingInline: space.s4,
    textDecoration: "none",
    alignItems: "center",
    backgroundColor: { [HIGHLIGHTED]: color.backgroundSubtle, default: null },
    boxShadow: {
      [HIGHLIGHTED]: `inset 3px 0 0 ${color.text}`,
      default: null,
    },
    boxSizing: "border-box",
    color: color.text,
    columnGap: space.s3,
    cursor: "pointer",
    display: "flex",
    minBlockSize: size.tap,
  },
  empty: {
    gap: space.s3,
    paddingBlock: space.s5,
    paddingInline: space.s4,
    alignItems: "center",
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    color: color.textMuted,
    display: "flex",
    flexDirection: "column",
    fontSize: size.sm,
    textAlign: "center",
  },
  emptyIcon: { blockSize: "2rem", inlineSize: "2rem" },
  emptyTitle: {
    margin: 0,
    color: color.text,
    fontSize: size.base,
    fontWeight: 600,
  },
  emptyHelp: { margin: 0, maxInlineSize: "26rem", textWrap: "balance" },
  browse: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      [media.phone]: "1fr",
    },
  },
  past: { position: "relative" },
  pastItem: { paddingInlineEnd: `calc(${size.tap} + ${space.s4})` },
  pastText: {
    overflow: "hidden",
    flexGrow: 1,
    minInlineSize: 0,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  newTab: {
    placeItems: "center",
    blockSize: size.tap,
    color: { default: color.textMuted, ":hover": color.text },
    display: "grid",
    inlineSize: size.tap,
    insetBlockStart: 0,
    insetInlineEnd: space.s2,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -3 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    position: "absolute",
  },
  pastHead: {
    alignItems: "baseline",
    display: "flex",
    justifyContent: "space-between",
  },
  forget: {
    font: "inherit",
    borderStyle: "none",
    paddingInline: space.s4,
    textDecoration: "underline",
    backgroundColor: "transparent",
    color: { default: color.textMuted, ":hover": color.text },
    cursor: "pointer",
    fontSize: size.xs,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -3 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  itemText: { flexGrow: 1, minInlineSize: 0, overflowWrap: "anywhere" },
  name: { fontWeight: 600 },
  detail: {
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    color: color.textMuted,
    display: "-webkit-box",
    fontSize: size.sm,
  },
  status: { color: color.textMuted, flexShrink: 0, fontSize: size.xs },
  help: {
    paddingBlock: space.s2,
    paddingInline: space.s4,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    color: color.textMuted,
    columnGap: space.s4,
    display: { default: "flex", [media.tablet]: "none" },
    flexShrink: 0,
    fontSize: size.xs,
  },
});

const lawWords = ({ short, cite, title }: RegulationItem) =>
  short === null
    ? { name: cite, detail: title }
    : { name: short, detail: `${cite} · ${title}` };

const styleOf = (place: ReturnType<typeof placeOver> | undefined) =>
  place === undefined
    ? undefined
    : {
        "inline-size": `${place.width}px`,
        "inset-block-start": `${place.top}px`,
        "inset-inline": `${place.left}px auto`,
        "margin-inline": "0",
      };

const isFiltered = ({ jenis, tahun, status }: RegulationsSearch) =>
  [jenis, tahun, status].some((filter) => filter !== "");

const announce = (change: ListAnnouncement) =>
  change.type === "results" ? `${change.count} pilihan` : null;

const Row = (props: {
  href: string;
  isPast?: boolean;
  children: JSX.Element;
}) => (
  <CommandItem
    class={css(styles.item, props.isPast === true && styles.pastItem)}
    value={props.href}
    render={(attributes) => (
      <a {...attributes} href={props.href}>
        {attributes.children}
      </a>
    )}
  >
    {props.children}
  </CommandItem>
);

const Group = (props: { title: string; children: JSX.Element }) => (
  <CommandGroup>
    <CommandGroupLabel class={css(styles.groupLabel)}>
      {props.title}
    </CommandGroupLabel>
    {props.children}
  </CommandGroup>
);

const Named = (props: {
  name: string;
  detail: string;
  query: string;
  status: { key: string | null; label: string | null } | null;
}) => (
  <>
    <span class={css(styles.itemText)}>
      <span class={css(styles.name)}>
        <MatchedText text={props.name} query={props.query} />
      </span>
      <span class={css(styles.detail)}>
        <MatchedText text={props.detail} query={props.query} />
      </span>
    </span>
    <Show when={props.status?.label}>
      {(label) => (
        <span class={css(styles.status)}>
          <StatusLabel statusKey={props.status?.key ?? ""} label={label()} />
        </span>
      )}
    </Show>
  </>
);

const LawRow = (props: { law: RegulationItem; query: string }) => (
  <Row href={props.law.u}>
    <Named
      {...lawWords(props.law)}
      query={props.query}
      status={{ key: props.law.statusKey, label: props.law.statusLabel }}
    />
  </Row>
);

const ArticleRow = (props: { article: SearchArticle; query: string }) => (
  <Row href={props.article.url}>
    <Named
      name={props.article.label}
      query={props.query}
      detail={[props.article.law.cite, props.article.law.title]
        .filter((part) => part !== null)
        .join(" · ")}
      status={props.article.law.status}
    />
  </Row>
);

const SearchRow = (props: { href: string; children: JSX.Element }) => (
  <Row href={props.href}>
    <MagnifyingGlass class={css(styles.icon)} aria-hidden="true" />
    <span class={css(styles.itemText)}>{props.children}</span>
  </Row>
);

const PastSearches = (props: {
  searches: readonly PastSearch[];
  onForget: () => void;
}) => (
  <CommandGroup>
    <div class={css(styles.pastHead)}>
      <CommandGroupLabel class={css(styles.groupLabel)}>
        Pencarian terakhir
      </CommandGroupLabel>
      <button
        class={css(styles.forget)}
        type="button"
        onClick={() => {
          props.onForget();
        }}
      >
        Hapus riwayat
      </button>
    </div>
    <For each={props.searches}>
      {({ label, href }) => (
        <div class={css(styles.past)}>
          <Row href={href} isPast>
            <ClockCounterClockwise
              class={css(styles.icon)}
              aria-hidden="true"
            />
            <span class={css(styles.pastText)}>{label}</span>
          </Row>
          <a
            class={css(styles.newTab)}
            href={href}
            target="_blank"
            rel="noopener"
            title="Buka di tab baru"
            aria-label={`Buka ${label} di tab baru`}
          >
            <ArrowSquareOut class={css(styles.icon)} aria-hidden="true" />
          </a>
        </div>
      )}
    </For>
  </CommandGroup>
);

type Matches = ReturnType<typeof quickMatches>;

const NO_MATCH: Matches = { articles: [], laws: [], direct: false };

const nameOf = (
  href: string,
  { articles, laws }: Matches,
  topics: readonly TopicEntry[]
) => {
  const law = laws.find(({ u }) => u === href);

  if (law !== undefined) {
    return Object.values(lawWords(law)).join(" · ");
  }

  return (
    articles.find(({ url }) => url === href)?.label ??
    topics.find((topic) => topic.href === href)?.name ??
    v.parse(regulationsSearch, queryOf(new URL(href, location.origin).search)).q
  );
};

const NoSearches = () => (
  <div class={css(styles.empty)}>
    <ClockCounterClockwise class={css(styles.emptyIcon)} aria-hidden="true" />
    <p class={css(styles.emptyTitle)}>Belum ada pencarian</p>
    <p class={css(styles.emptyHelp)}>
      Ketik kata kunci, nomor peraturan, atau pasal, misalnya “pasal 27 UU ITE”.
      Pencarian terakhir Anda akan muncul di sini.
    </p>
  </div>
);

const BROWSE = [
  {
    href: PERATURAN_PATH,
    label: "Semua peraturan",
    detail: "Menurut jenis, tahun, status",
  },
  { href: TOPICS_PATH, label: "Semua topik", detail: "Dari A sampai Z" },
];

// WARNING: these rows are always listed, so the history leaves them out: the same link twice breaks the list.
const isAlwaysListed = (href: string) =>
  BROWSE.some((link) => link.href === href);

const Browse = () => (
  <Group title="Telusuri">
    <div class={css(styles.browse)}>
      <For each={BROWSE}>
        {({ href, label, detail }) => (
          <Row href={href}>
            <span class={css(styles.itemText)}>
              <span class={css(styles.name)}>{label}</span>
              <span class={css(styles.detail)}>{detail}</span>
            </span>
            <ArrowRight class={css(styles.icon)} aria-hidden="true" />
          </Row>
        )}
      </For>
    </div>
  </Group>
);

const TopicRows = (props: { topics: readonly TopicEntry[]; query: string }) => (
  <Group title="Topik">
    <For each={props.topics}>
      {({ href, name, count }) => (
        <Row href={href}>
          <span class={css(styles.itemText, styles.name)}>
            <MatchedText text={name} query={props.query} />
          </span>
          <span class={css(styles.status)}>{count} peraturan</span>
        </Row>
      )}
    </For>
  </Group>
);

const Results = (props: {
  query: string;
  shown: RegulationsSearch;
  found: Matches;
  topics: readonly TopicEntry[];
}) => {
  const FullText = () => (
    <Group title="Teks lengkap">
      <SearchRow
        href={regulationsUrl({
          ...props.shown,
          q: props.query,
          nomor: "",
          judul: "",
          halaman: 1,
        })}
      >
        Cari <strong>{props.query}</strong>{" "}
        {isFiltered(props.shown)
          ? "di isi peraturan, dengan filter yang dipilih"
          : "di isi semua peraturan"}
      </SearchRow>
    </Group>
  );

  const Topics = () => (
    <Show when={props.topics.length > 0}>
      <TopicRows topics={props.topics} query={props.query} />
    </Show>
  );

  return (
    <>
      <Show when={!props.found.direct}>
        <FullText />
        <Topics />
      </Show>
      <Show when={props.found.articles.length > 0}>
        <Group title="Pasal">
          <For each={props.found.articles}>
            {(article) => <ArticleRow article={article} query={props.query} />}
          </For>
        </Group>
      </Show>
      <Show when={props.found.laws.length > 0}>
        <Group title="Peraturan">
          <For each={props.found.laws}>
            {(law) => <LawRow law={law} query={props.query} />}
          </For>
        </Group>
      </Show>
      <Show when={props.found.direct}>
        <Topics />
        <FullText />
      </Show>
    </>
  );
};

const Panel = (props: {
  shown: RegulationsSearch;
  onDone: (href?: string) => void;
}) => {
  const [text, setText] = createSignal(untrack(() => props.shown.q));
  let head: HTMLElement | undefined;
  const [catalog, setCatalog] = createSignal<Catalog | undefined>(undefined);

  const [topics, setTopics] = createSignal<TopicIndex>({
    everyday: [],
    topics: [],
  });

  const [searches, setSearches] = createSignal(readSearches());
  const query = () => text().trim();

  const items = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined ? [] : buildSearchItems(loaded);
  });

  const found = createMemo(() => {
    const loaded = catalog();

    return loaded === undefined
      ? NO_MATCH
      : quickMatches(query(), loaded, items());
  });

  const foundTopics = createMemo(
    () =>
      [
        ...matchTopics(topics().everyday, query()),
        ...matchTopics(topics().topics, query()),
      ].slice(0, TOPIC_LIMIT),
    {
      equals: (a, b) =>
        a.length === b.length && a.every((topic, at) => topic === b[at]),
    }
  );

  onSettled(() => {
    head?.querySelector("input")?.select();

    void (async () => {
      try {
        setCatalog(await loadCatalog());
      } catch (error) {
        console.error("Law catalog failed to load", error);
      }
    })();

    void (async () => {
      try {
        setTopics(await topicsQuery());
      } catch (error) {
        console.error("Topics failed to load", error);
      }
    })();
  });

  return (
    <Command
      class={css(styles.command)}
      filter={false}
      autoHighlight
      query={text()}
      onQueryChange={(next, details) => {
        if (details.reason === "escape-key") {
          props.onDone();
        } else {
          setText(next);
        }
      }}
      onAction={(href) => {
        if (!isAlwaysListed(href)) {
          rememberSearch(
            searches().find((past) => past.href === href) ?? {
              label: nameOf(href, found(), foundTopics()),
              href,
            }
          );
        }

        props.onDone(href);
      }}
      announcement={announce}
    >
      <div
        class={css(styles.head)}
        ref={(element: HTMLElement) => {
          head = element;
        }}
      >
        <MagnifyingGlass class={css(styles.icon)} aria-hidden="true" />
        <CommandInput
          class={css(styles.input)}
          aria-label="Cari peraturan"
          placeholder="Cari UU, pasal, atau kata kunci…"
          maxlength={200}
          autocomplete="off"
          enterkeyhint="search"
        />
        <DialogClose class={css(styles.close)} aria-label="Tutup pencarian">
          <X class={css(styles.icon)} aria-hidden="true" />
        </DialogClose>
      </div>
      <CommandList class={css(styles.list)} aria-label="Hasil pencarian">
        <Show
          when={query() !== ""}
          fallback={
            <>
              <Show when={searches().length > 0} fallback={<NoSearches />}>
                <PastSearches
                  searches={searches()}
                  onForget={() => {
                    forgetSearches();
                    setSearches([]);
                    head?.querySelector("input")?.focus();
                  }}
                />
              </Show>
              <Browse />
            </>
          }
        >
          <Results
            query={query()}
            shown={props.shown}
            found={found()}
            topics={foundTopics()}
          />
        </Show>
      </CommandList>
      <div class={css(styles.help)} aria-hidden="true">
        <span>↑ ↓ pilih</span>
        <span>Enter buka</span>
        <span>Esc tutup</span>
      </div>
    </Command>
  );
};

const NO_SEARCH = v.parse(regulationsSearch, {});

/** The site's one search: the header's button, which shows the words of the results on the page, and the dialog it opens (also ⌘K, Ctrl+K). It offers the pasal and laws a query names, and leads to `/peraturan/` for the full text. */
export const SearchDialog = () => {
  const location = useLocation();
  const hydrated = useHydrated();
  const [open, setOpen] = createSignal(false);
  const [toResults, setToResults] = createSignal(false);

  const [place, setPlace] = createSignal<
    ReturnType<typeof placeOver> | undefined
  >(undefined);

  let slot: HTMLElement | undefined;

  // WARNING: prerendered pages have no query string, so the search applies only after hydration.
  const shown = createMemo(() =>
    hydrated() && slashed(location.pathname) === PERATURAN_PATH
      ? v.parse(regulationsSearch, queryOf(location.search))
      : NO_SEARCH
  );

  const show = () => {
    const button = slot?.querySelector("button");

    setPlace(
      button === null || button === undefined || matchMedia(PHONE).matches
        ? undefined
        : placeOver(
            button.getBoundingClientRect(),
            document.documentElement.clientWidth
          )
    );
    setToResults(false);
    setOpen(true);
  };

  const finish = (href: string | undefined) => {
    const next = new URL(href ?? location.pathname, window.location.href);

    if (
      next.pathname === PERATURAN_PATH &&
      next.href !== window.location.href
    ) {
      setToResults(true);
      focusNextResults();
    }

    setOpen(false);
  };

  return (
    <Dialog
      open={open()}
      onOpenChange={(next) => {
        if (next) {
          show();
        } else {
          setOpen(false);
        }
      }}
    >
      <div
        ref={(element: HTMLElement) => {
          slot = element;
        }}
      >
        <DialogTrigger
          class={css(field.base, styles.trigger)}
          shortcut={SEARCH_SHORTCUT}
          onFocus={prefetchSearch}
          onPointerEnter={prefetchSearch}
        >
          <MagnifyingGlass class={css(styles.icon)} aria-hidden="true" />
          <span class={css(styles.triggerText)}>
            <Show
              when={shown().q !== ""}
              fallback={
                <>
                  Cari UU<span class={css(styles.pasal)}>, pasal</span>
                  <span class={css(styles.words)}>, atau kata kunci</span>…
                </>
              }
            >
              <span class={css(accessibility.visuallyHidden)}>
                Cari peraturan:{" "}
              </span>
              <span class={css(styles.current)}>{shown().q}</span>
            </Show>
          </span>
          <DialogShortcut class={css(styles.keys)} />
        </DialogTrigger>
      </div>
      <DialogBackdrop class={css(styles.backdrop)} />
      <DialogContent
        class={css(styles.dialog)}
        style={styleOf(place())}
        initialFocus="[role=combobox]"
        finalFocus={toResults() ? "none" : "trigger"}
      >
        <DialogTitle class={css(accessibility.visuallyHidden)}>
          Cari peraturan
        </DialogTitle>
        <Panel shown={shown()} onDone={finish} />
      </DialogContent>
    </Dialog>
  );
};
