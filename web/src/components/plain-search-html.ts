import { escapeHtml } from "../lib/plain-search-shell.ts";
import type {
  SearchArticle,
  SearchCollection,
  SearchLaw,
  SearchMatches,
} from "../lib/search-matches.ts";
import { css } from "../styles/css.ts";
import { linkClass, linkStyles } from "../styles/link.ts";
import { badgeClass } from "./badge.tsx";
import { searchStyles } from "./search-results.tsx";

const named = (...styles: Parameters<typeof css>) => css(...styles) ?? "";

const classes = {
  results: named(searchStyles.results),
  group: named(searchStyles.group),
  heading: named(searchStyles.heading),
  list: named(searchStyles.list),
  item: named(searchStyles.item),
  lawName: named(searchStyles.name, linkStyles.base),
  collectionName: named(
    searchStyles.name,
    searchStyles.nameLarge,
    linkStyles.base
  ),
  meta: named(searchStyles.meta),
  tag: named(searchStyles.tag),
  children: named(searchStyles.children),
  child: named(searchStyles.child),
  role: named(searchStyles.role),
  muted: named(searchStyles.muted),
  hint: named(searchStyles.hint),
};

const span = (text: string, className?: string) =>
  className === undefined
    ? `<span>${escapeHtml(text)}</span>`
    : `<span class="${className}">${escapeHtml(text)}</span>`;

const link = (href: string, text: string, className: string) =>
  `<a class="${className}" href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;

const changedBadge = (changed: number) =>
  changed > 0 ? span(`diubah ${changed}×`, badgeClass("diubah")) : "";

const lawBadges = (law: SearchLaw) =>
  (law.status === null
    ? ""
    : span(law.status.label, badgeClass(law.status.key))) +
  changedBadge(law.changed);

const lawItem = (law: SearchLaw, href = law.url, name = law.name) =>
  `<li class="${classes.item}">${link(href, name, classes.lawName)}<div class="${classes.meta}">${span(law.cite)}${law.title === null ? "" : span(law.title)}${lawBadges(law)}</div></li>`;

const group = (title: string, body: string) =>
  `<section class="${classes.group}"><h2 class="${classes.heading}">${title}</h2>${body}</section>`;

const list = (items: string[]) =>
  `<ul class="${classes.list}">${items.join("")}</ul>`;

const articles = (found: SearchArticle[]) =>
  group(
    "Pasal",
    list(found.map(({ law, url, label }) => lawItem(law, url, label)))
  );

const member = (entry: SearchCollection["members"][number]) =>
  `<li class="${classes.child}">${span(entry.role, classes.role)} ${
    entry.url === null
      ? escapeHtml(entry.cite)
      : link(entry.url, entry.cite, linkClass ?? "")
  }${entry.title === null ? "" : span(` ${entry.title}`, classes.muted)}</li>`;

const collection = (found: SearchCollection) =>
  `<li class="${classes.item}">${link(found.url, found.name, classes.collectionName)}<div class="${classes.meta}">${span("Koleksi", classes.tag)}${found.subject === null ? "" : span(found.subject)}${span(`${found.count} undang-undang`)}${changedBadge(found.changed)}</div><ul class="${classes.children}">${found.members.map((entry) => member(entry)).join("")}</ul></li>`;

/** The groups of a search as HTML, in the markup of `components/search-results.tsx`. */
export const plainResultsHtml = (query: string, found: SearchMatches) => {
  const empty =
    found.articles.length === 0 &&
    found.collections.length === 0 &&
    found.laws.length === 0;

  return `<div class="${classes.results}">${found.articles.length > 0 ? articles(found.articles) : ""}${found.collections.length > 0 ? group("Koleksi", list(found.collections.map((entry) => collection(entry)))) : ""}${found.laws.length > 0 ? group("Nomor dan judul", list(found.laws.map((law) => lawItem(law)))) : ""}${empty ? `<p>Tidak ada hasil untuk &quot;${escapeHtml(query)}&quot;. Periksa ejaannya, coba kata lain, atau cari dengan nomor (mis. 4/2009).</p>` : ""}<p class="${classes.hint}">Pencarian isi peraturan membutuhkan JavaScript.</p></div>`;
};
