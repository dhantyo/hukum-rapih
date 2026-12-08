import { searchUrl } from "./search-form.ts";

const BOX = 'aria-label="Cari teks hukum"';
const BOX_END = "</search>";
const HEAD_END = "</head>";
const MAIN_END = "</main>";
const QUERY_ATTRIBUTE = /\bname="q" value(?=[\s>])/u;
const HEAD_SCRIPT = /<script\b[\s\S]*?<\/script>/gu;
const HEAD_PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu;

const ESCAPES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
]);

export const escapeHtml = (text: string) =>
  text.replaceAll(/[&<>"]/gu, (char) => ESCAPES.get(char) ?? char);

const indexOfMarker = (html: string, marker: string, from = 0) => {
  const at = html.indexOf(marker, from);

  if (at === -1) {
    throw new Error(`The search page has no ${marker}`);
  }

  return at;
};

/**
 * The prerendered `/cari/` page without the scripts that would hydrate it: the plain results
 * replace its body, so the page must not hydrate against the body it was rendered with.
 */
export const plainShell = (searchPage: string) => {
  const headEnd = indexOfMarker(searchPage, HEAD_END);

  return (
    searchPage
      .slice(0, headEnd)
      .replaceAll(HEAD_SCRIPT, "")
      .replaceAll(HEAD_PRELOAD, "") + searchPage.slice(headEnd)
  );
};

const redirectScript = (query: string) =>
  `<script>location.replace(${JSON.stringify(searchUrl(query))})</script>`;

/** The shell for one search: the field holds the query and `results` stands where the groups go. */
export const plainPage = (shell: string, query: string, results: string) => {
  const head = indexOfMarker(shell, HEAD_END);
  const page = `${shell.slice(0, head)}${redirectScript(query)}${shell.slice(head)}`;

  if (query === "") {
    return page;
  }

  const box = indexOfMarker(page, BOX);
  const boxEnd = indexOfMarker(page, BOX_END, box) + BOX_END.length;
  const field = page.slice(box, boxEnd);

  if (!QUERY_ATTRIBUTE.test(field)) {
    throw new Error("The search page has no query field to fill");
  }

  return (
    page.slice(0, box) +
    field.replace(QUERY_ATTRIBUTE, `name="q" value="${escapeHtml(query)}"`) +
    results +
    page.slice(indexOfMarker(page, MAIN_END, boxEnd))
  );
};
