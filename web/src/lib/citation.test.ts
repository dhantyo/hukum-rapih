import { describe, expect, it } from "vitest";

import { pasalCitation } from "./citation.ts";

const ITE = "UU 11/2008";

describe(pasalCitation, () => {
  it("cites a pasal of a law's own text by the law alone", () => {
    expect(pasalCitation("27", { cite: ITE, asOf: null }, ["UU 19/2016"])).toBe(
      "Pasal 27 UU 11/2008"
    );
  });

  it("names the laws that changed a merged pasal and the date of the text", () => {
    expect(
      pasalCitation("27", { cite: ITE, asOf: "2024-01-02" }, [
        "UU 19/2016",
        "UU 1/2024",
        "UU 1/2024",
      ])
    ).toBe(
      "Pasal 27 UU 11/2008 sebagaimana diubah UU 19/2016 dan UU 1/2024, teks per 2 Januari 2024"
    );
  });

  it("gives only the date for a merged pasal no law changed", () => {
    expect(pasalCitation("3", { cite: ITE, asOf: "2016-11-25" }, [])).toBe(
      "Pasal 3 UU 11/2008, teks per 25 November 2016"
    );
  });
});
