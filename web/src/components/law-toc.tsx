import * as stylex from "@stylexjs/stylex";
import { createEffect, For, onCleanup, Show } from "solid-js";

import type { LawComparison } from "../lib/compare.ts";
import { markOf } from "../lib/compared-pasal.ts";
import type { Mark } from "../lib/compared-pasal.ts";
import { pasalKey } from "../lib/display.ts";
import { lampiranUrl } from "../lib/paths.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { panel } from "../styles/panel.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { MarkIcon } from "./compare-block.tsx";
import { setAllFolds } from "./law-fold.tsx";
import { PasalJump } from "./pasal-jump.tsx";

const NO_PENJELASAN = ':is([data-penjelasan="sembunyi"])';

const current = ":is([aria-current])";

const styles = stylex.create({
  head: {
    gap: space.s2,
    alignItems: "baseline",
    display: "flex",
    justifyContent: "space-between",
    marginBlockEnd: space.s3,
  },
  folds: {
    gap: space.s3,
    display: "flex",
  },
  foldButton: {
    font: "inherit",
    borderRadius: size.radius,
    borderWidth: 0,
    marginBlock: `calc(-1 * ${space.s3})`,
    paddingBlock: space.s3,
    paddingInline: 0,
    backgroundColor: "transparent",
    color: color.accent,
    cursor: "pointer",
    fontSize: size.sm,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    textDecorationLine: { default: "none", ":hover": "underline" },
    textUnderlineOffset: "0.15em",
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  chapterLink: {
    paddingBlock: {
      default: space.s1,
    },
    textDecoration: "none",
    borderInlineStartColor: {
      [current]: color.accent,
      default: "transparent",
    },
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: space.hairline,
    color: { [current]: color.accent, default: color.text },
    display: "block",
    lineHeight: 1.35,
    paddingInlineEnd: space.s3,
    paddingInlineStart: `calc(${space.s3} - ${space.hairline})`,
  },
  label: {
    color: color.textMuted,
    display: "block",
    fontSize: size.xs,
  },
  block: { display: "block" },
  range: { color: color.textMuted, display: "block", fontSize: size.xs },
  counts: {
    gap: space.s2,
    display: "flex",
    fontSize: size.xs,
    fontWeight: 600,
    marginBlockStart: space.hairline,
  },
  count: {
    gap: space.hairline,
    alignItems: "center",
    display: "inline-flex",
  },
  grid: {
    margin: 0,
    padding: 0,
    gap: space.s1,
    listStyle: "none",
    marginBlock: `${space.s1} ${space.s2}`,
    display: "flex",
    flexWrap: "wrap",
    marginInlineStart: space.s3,
  },
  cell: {
    borderRadius: size.radius,
    paddingInline: space.s1,
    placeItems: "center",
    textDecoration: {
      default: "none",
      ":is([data-mk=del])": "line-through",
    },
    backgroundColor: {
      [current]: color.backgroundSubtle,
      default: null,
      ":is([data-mk=del])": color.delBackground,
      ":is([data-mk=ins])": color.insBackground,
      ":is([data-mk=mod])": color.modBackground,
    },
    color: {
      [current]: color.accent,
      default: color.text,
      ":is([data-mk=del])": color.delText,
      ":is([data-mk=ins])": color.insText,
      ":is([data-mk=mod])": color.modText,
    },
    display: "grid",
    fontSize: size.xs,
    fontVariantNumeric: "tabular-nums",
    fontWeight: { [current]: 600, default: null, ":is([data-mk])": 600 },
    minBlockSize: {
      default: space.s6,
    },
    minInlineSize: {
      default: "2.25rem",
    },
  },
  summary: { listStyle: "none", cursor: "pointer" },
  penjelasan: {
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENJELASAN)]: "none",
    },
  },
});

interface Cell {
  num: string;
  href: string;
  id?: string;
  mark?: Mark;
}

const articles = (root: AknNode) => {
  const found: AknNode[] = [];

  const visit = (node: AknNode) => {
    if (node.tag === "article") {
      found.push(node);
    } else {
      for (const child of node.children) {
        visit(child);
      }
    }
  };

  visit(root);

  return found;
};

const range = (cells: Cell[]) => {
  if (cells.length === 0) {
    return "";
  }

  return cells.length === 1
    ? `Pasal ${cells[0].num}`
    : `Pasal ${cells[0].num}–${cells.at(-1)?.num}`;
};

const cellsOf = (
  nodes: AknNode[],
  anchors: TextOutline["anchors"],
  comparison: LawComparison | undefined
) => {
  const marks = new Map(
    comparison?.rows.flatMap((row) => {
      const mark = markOf(row.status);

      return mark === undefined ? [] : [[row.num, mark] as const];
    })
  );

  return nodes
    .filter((node) => isPresent(node.num))
    .flatMap((node) => {
      const eId = node.eId ?? "";
      const alias = Object.hasOwn(anchors, eId) ? anchors[eId] : undefined;
      const num = node.num ?? "";

      const inserted = (comparison?.after[eId] ?? []).map(
        (insertedNum) =>
          ({
            num: insertedNum,
            href: `#cmp-pasal-${pasalKey(insertedNum)}`,
            id: `cmp-pasal-${pasalKey(insertedNum)}`,
            mark: marks.get(insertedNum) ?? "ins",
          }) satisfies Cell
      );

      return [
        {
          num,
          href: `#${alias ?? eId}`,
          id: eId,
          mark: alias === undefined ? undefined : marks.get(num),
        } satisfies Cell,
        ...inserted,
      ];
    });
};

const counts = (cells: Cell[]) => {
  const total: Record<Mark, number> = { mod: 0, ins: 0, del: 0 };

  for (const cell of cells) {
    if (cell.mark !== undefined) {
      total[cell.mark] += 1;
    }
  }

  return (["mod", "ins", "del"] as const).flatMap((mark) =>
    total[mark] > 0 ? [{ mark, count: total[mark] }] : []
  );
};

type Links = Map<string, HTMLElement>;

interface TocLinks {
  chapters: Links;
  pasal: Links;
}

const listLink = (links: Links, id: string | undefined) => {
  let listed: HTMLElement | undefined;

  onCleanup(() => {
    if (isPresent(id) && links.get(id) === listed) {
      links.delete(id);
    }
  });

  return (link: HTMLElement) => {
    listed = link;

    if (isPresent(id)) {
      links.set(id, link);
    }
  };
};

const PasalGrid = (props: { cells: Cell[]; label: string; links: Links }) => (
  <ol class={css(styles.grid)} aria-label={props.label}>
    <For each={props.cells}>
      {(cell) => (
        <li>
          <a
            class={css(linkStyles.base, styles.cell)}
            href={cell.href}
            target="_self"
            ref={listLink(props.links, cell.id)}
            data-mk={cell.mark}
          >
            {cell.num}
          </a>
        </li>
      )}
    </For>
  </ol>
);

const Chapter = (props: {
  links: TocLinks;
  chapter: AknNode;
  anchors: TextOutline["anchors"];
  comparison?: LawComparison;
}) => {
  const cells = () =>
    cellsOf(articles(props.chapter), props.anchors, props.comparison);

  const changes = () => counts(cells());

  return (
    <li data-ch={props.chapter.eId}>
      <details
        open={changes().length > 0}
        data-keep={changes().length > 0 ? "" : undefined}
      >
        <summary class={css(styles.summary)}>
          <a
            href={`#${props.chapter.eId}`}
            target="_self"
            class={css(linkStyles.base, styles.chapterLink)}
            ref={listLink(props.links.chapters, props.chapter.eId)}
          >
            <span class={css(styles.label)}>BAB {props.chapter.num}</span>
            {isPresent(props.chapter.heading) && (
              <span class={css(styles.block)}>{props.chapter.heading}</span>
            )}
            {cells().length > 0 && (
              <span class={css(styles.range)}>{range(cells())}</span>
            )}
            <Show when={changes().length > 0}>
              <span class={css(styles.counts)}>
                <For each={changes()}>
                  {(change) => (
                    <span class={css(styles.count)}>
                      <MarkIcon kind={change.mark} />
                      {change.count}
                    </span>
                  )}
                </For>
              </span>
            </Show>
          </a>
        </summary>
        <Show when={cells().length > 0}>
          <PasalGrid
            links={props.links.pasal}
            cells={cells()}
            label={`Pasal dalam Bab ${props.chapter.num}`}
          />
        </Show>
      </details>
    </li>
  );
};

const keepVisible = (link: HTMLElement) => {
  const pane = link.closest("aside");

  if (pane === null || pane.scrollHeight <= pane.clientHeight) {
    return;
  }

  const inner = link.getBoundingClientRect();
  const outer = pane.getBoundingClientRect();

  if (inner.top < outer.top || inner.bottom > outer.bottom) {
    pane.scrollTop += inner.top - outer.top - outer.height / 3;
  }
};

type LinkKind = "chLink" | "pasal";

const followReading = ({ chapters, pasal }: TocLinks) => {
  const marked = new Map<LinkKind, HTMLElement>();
  let opened: HTMLDetailsElement | null = null;

  const follow = (kind: LinkKind, link: HTMLElement) => {
    marked.get(kind)?.removeAttribute("aria-current");
    link.setAttribute("aria-current", "true");
    marked.set(kind, link);

    const details = link.closest("details");

    if (details !== null && details !== opened) {
      if (opened !== null && !Object.hasOwn(opened.dataset, "keep")) {
        opened.open = false;
      }

      details.open = true;
      opened = details;
    }

    keepVisible(link);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }

        const { id } = entry.target;
        const chapter = chapters.get(id);
        const cell = pasal.get(id);

        if (chapter !== undefined) {
          follow("chLink", chapter);
        }

        if (cell !== undefined) {
          follow("pasal", cell);
        }
      }
    },
    { rootMargin: "0px 0px -70% 0px" }
  );

  for (const id of [...chapters.keys(), ...pasal.keys()]) {
    const target = document.querySelector(`#${CSS.escape(id)}`);

    if (target !== null) {
      observer.observe(target);
    }
  }

  return () => {
    observer.disconnect();
  };
};

/** A link to each of a law's Lampiran pages, as items of a contents list; `here` is the
 * number (from 1) of the Lampiran the page shows. */
export const LampiranLinks = (props: {
  law: string;
  names: readonly string[];
  here?: number;
}) => (
  <For each={props.names}>
    {(name, index) => (
      <li>
        <a
          href={lampiranUrl(props.law, index() + 1)}
          aria-current={props.here === index() + 1 ? "page" : undefined}
          class={css(linkStyles.base, styles.chapterLink)}
        >
          <span class={css(styles.label)}>{name}</span>
        </a>
      </li>
    )}
  </For>
);

export const Toc = (props: {
  text: TextOutline;
  comparison?: LawComparison;
  /** a law's path and the names of its Lampiran, each on a page of its own */
  lampiran?: { law: string; names: readonly string[] };
}) => {
  const links: TocLinks = { chapters: new Map(), pasal: new Map() };

  const chapters = () =>
    props.text.body.filter((node) => node.tag === "chapter");

  const loose = () =>
    chapters().length === 0
      ? cellsOf(
          props.text.body.flatMap(articles),
          props.text.anchors,
          props.comparison
        )
      : [];

  createEffect(
    () => [props.text, props.comparison] as const,
    () => followReading(links)
  );

  const targets = () =>
    cellsOf(
      props.text.body.flatMap(articles),
      props.text.anchors,
      props.comparison
    );

  return (
    <nav id="daftar-isi" aria-label="Daftar isi">
      <div class={css(styles.head)}>
        <h2 class={css(panel.title)}>Daftar isi</h2>
        <span class={css(styles.folds)}>
          <button
            type="button"
            class={css(styles.foldButton)}
            onClick={() => {
              setAllFolds(false);
            }}
          >
            Tutup semua
          </button>
          <button
            type="button"
            class={css(styles.foldButton)}
            onClick={() => {
              setAllFolds(true);
            }}
          >
            Buka semua
          </button>
        </span>
      </div>
      <Show when={Object.keys(props.text.anchors).length > 0}>
        <PasalJump targets={targets()} />
      </Show>
      <ol class={css(styles.list)}>
        <For each={chapters()}>
          {(chapter) => (
            <Chapter
              links={links}
              chapter={chapter}
              anchors={props.text.anchors}
              comparison={props.comparison}
            />
          )}
        </For>
        <Show when={loose().length > 0}>
          <li>
            <PasalGrid links={links.pasal} cells={loose()} label="Pasal" />
          </li>
        </Show>
        <Show when={props.text.explanation}>
          <li class={css(styles.penjelasan)}>
            <a
              href="#penjelasan"
              target="_self"
              class={css(linkStyles.base, styles.chapterLink)}
            >
              <span class={css(styles.label)}>Penjelasan</span>
            </a>
          </li>
        </Show>
        <Show when={props.lampiran}>
          {(lampiran) => (
            <LampiranLinks law={lampiran().law} names={lampiran().names} />
          )}
        </Show>
      </ol>
    </nav>
  );
};
