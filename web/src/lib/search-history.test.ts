import { describe, expect, it } from "vitest";

import { HISTORY_LIMIT, withSearch } from "./search-history.ts";

const search = (label: string) => ({
  label,
  href: `/peraturan/?q=${encodeURIComponent(label)}`,
});

describe(withSearch, () => {
  it("puts a repeated search first instead of listing it twice", () => {
    const past = [search("cuti"), search("tanah")];

    expect(withSearch(past, search("tanah"))).toStrictEqual([
      search("tanah"),
      search("cuti"),
    ]);
  });

  it("keeps one row for the same words searched with other filters", () => {
    const filtered = { label: "cuti", href: "/peraturan/?q=cuti&jenis=uu" };

    expect(withSearch([search("cuti")], filtered)).toStrictEqual([filtered]);
  });

  it("drops the oldest past the limit", () => {
    const past = Array.from({ length: HISTORY_LIMIT }, (_, index) =>
      search(`kata ${index}`)
    );

    expect(withSearch(past, search("baru"))).toStrictEqual([
      search("baru"),
      ...past.slice(0, -1),
    ]);
  });
});
