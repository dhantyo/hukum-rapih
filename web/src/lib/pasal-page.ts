import { isServer } from "@solidjs/web";

import type { PasalNote } from "../components/article-notes.tsx";
import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import type { DocumentView } from "./document-view.ts";
import { splitExplanations } from "./explanations.ts";
import { mergedPage, mergedSlug, versionTitle } from "./law-page.ts";
import { lawView } from "./law-view.ts";
import { mergedView } from "./merged-view.ts";
import { outlineOfStops } from "./nav-outline.ts";
import type { NavOutline } from "./nav-outline.ts";
import { pasalSequence } from "./pasal-sequence.ts";
import type { PasalStop } from "./pasal-sequence.ts";
import { LATEST, lawTextUrl, ORIGINAL_TEXT } from "./paths.ts";
import {
  collectionQuery,
  collectionTextQuery,
  lawQuery,
  lawTextQuery,
} from "./queries.ts";
import { isPresent } from "./text.ts";

/** What the reader of one pasal at a time needs of a text, whichever pasal it shows (decision 0093). */
export interface PasalText {
  /** The page of the whole text, whose head, notices and status the reader takes over. */
  view: DocumentView;
  /** The address of the whole text. */
  href: string;
  /** The title of the whole text's page. */
  title: string;
  /** The law whose comparison page the notes link to. */
  law?: string;
  stops: PasalStop[];
  outline: NavOutline;
  articles: ReadonlyMap<string, AknNode>;
  explanations: ReadonlyMap<string, AknNode>;
  notes: Record<string, PasalNote[]>;
}

const articlesById = (body: readonly AknNode[]) => {
  const found = new Map<string, AknNode>();

  const visit = (nodes: readonly AknNode[]) => {
    for (const node of nodes) {
      if (node.tag !== "article") {
        visit(node.children);
      } else if (isPresent(node.eId)) {
        found.set(node.eId, node);
      }
    }
  };

  visit(body);

  return found;
};

const textPage = (
  view: DocumentView,
  full: { text: ReaderText; notes: PasalText["notes"] },
  page: Pick<PasalText, "href" | "title" | "law">
) => {
  const stops = pasalSequence(full.text);

  return {
    ...page,
    view,
    stops,
    outline: outlineOfStops(stops, page.href),
    articles: articlesById(full.text.body),
    explanations: splitExplanations(full.text).byPasal,
    notes: full.notes,
  } satisfies PasalText;
};

/**
 * The text at the address of `version` (`latest`, `asli` or a date) of the law at `path`, from the
 * files the whole text's page already publishes; null when the site has no such text. It is read
 * once and every pasal is drawn from it, so the next pasal needs no request.
 */
export const readPasalText = async (path: string, version: string) => {
  const law = await lawQuery(path);

  if (law === null) {
    return null;
  }

  const slug = mergedSlug(law);

  const page = {
    href: lawTextUrl(path, version),
    title: versionTitle(law, version),
  };

  if (slug !== undefined && version !== ORIGINAL_TEXT) {
    const [collection, full] = await Promise.all([
      collectionQuery(slug, version),
      collectionTextQuery(slug, version),
    ]);

    return collection === null || full === null
      ? null
      : textPage(mergedView(collection, mergedPage(law, version)), full, {
          ...page,
          law: full.law,
        });
  }

  const exists = version === LATEST || slug !== undefined;
  const full = exists ? await lawTextQuery(path) : null;

  return full === null ? null : textPage(lawView(law), full, page);
};

/** Reads the text ahead of the page. Only the browser does: the server renders no pasal (decision 0093). */
export const preloadPasalText = (path: string, version: string) => {
  if (!isServer) {
    void readPasalText(path, version);
  }
};
