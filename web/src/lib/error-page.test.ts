import { describe, expect, it } from "vitest";

import { errorPage } from "./error-page.ts";
import type { ErrorKind } from "./error-page.ts";

describe("error page text", () => {
  it.each<[ErrorKind, string, boolean]>([
    ["not-found", "Halaman tidak ditemukan", true],
    ["error", "Terjadi kesalahan", false],
  ])(
    "%s says its own title and offers the list of laws only for a missing page",
    (kind, title, toPeraturan) => {
      expect(errorPage[kind].title).toBe(title);
      expect(errorPage[kind].toPeraturan).toBe(toPeraturan);
    }
  );
});
