import { describe, expect, it } from "vitest";

import { escapeHtml, plainPage, plainShell } from "./plain-search-shell.ts";

const SEARCH_PAGE = [
  "<html><head><title>Cari</title>",
  '<script>window._$HY=1</script><link rel="modulepreload" href="/a.js">',
  '<link rel="stylesheet" href="/a.css">',
  '<script type="module" src="/b.js" async></script></head><body><main>',
  '<search aria-label="Cari teks hukum"><form>',
  '<input id="search-query" name="q" value class="x"></form></search>',
  "<p>Contoh: minerba</p></main><footer>kaki</footer></body></html>",
].join("");

describe("the plain search page", () => {
  const shell = plainShell(SEARCH_PAGE);

  it("drops the scripts and preloads that would hydrate the page", () => {
    expect(shell).not.toContain("_$HY");
    expect(shell).not.toContain("modulepreload");
    expect(shell).not.toContain("b.js");
    expect(shell).toContain('<link rel="stylesheet" href="/a.css">');
  });

  it("fills the field and puts the results in place of the examples", () => {
    const page = plainPage(shell, 'pajak "x"', "<div>hasil</div>");

    expect(page).toContain('name="q" value="pajak &quot;x&quot;" class="x"');
    expect(page).toContain("</search><div>hasil</div></main><footer>");
    expect(page).not.toContain("Contoh");
  });

  it("sends a browser with JavaScript on to the search that runs there", () => {
    expect(plainPage(shell, "a</script>b", "")).toContain(
      String.raw`location.replace("/cari/?q=a%3C%2Fscript%3Eb")`
    );
    expect(plainPage(shell, "", "")).toContain('location.replace("/cari/")');
  });

  it("keeps the examples for an empty search", () => {
    expect(plainPage(shell, "", "<div>hasil</div>")).toContain(
      "<p>Contoh: minerba</p>"
    );
  });

  it("fails loudly when the prerendered page changed shape", () => {
    expect(() => plainPage("<html><head></head></html>", "a", "")).toThrow(
      "no aria-label"
    );
  });

  it("escapes the characters that end an attribute", () => {
    expect(escapeHtml(`a&b<c>"d`)).toBe("a&amp;b&lt;c&gt;&quot;d");
  });
});
