import { describe, expect, it } from "vitest";

import { incompleteNotice } from "./incomplete-notice.ts";

const complete = {
  incomplete: false,
  missing: 0,
  unreadable: [],
  unapplied: [],
};

const law = (label: string, whole: boolean) => ({
  label,
  href: `/${label.toLowerCase().replace(" ", "/")}/`,
  whole,
});

describe(incompleteNotice, () => {
  it("says nothing on a complete text", () => {
    expect(incompleteNotice(complete)).toBeUndefined();
  });

  it("names the laws not applied, in whole and in part, and links them", () => {
    expect(
      incompleteNotice({
        ...complete,
        incomplete: true,
        unapplied: [
          law("UU 6/1965", true),
          law("UU 7/1965", true),
          law("UU 2/2014", false),
        ],
      })
    ).toStrictEqual({
      kind: "incomplete",
      text: "Teks ini belum lengkap: UU 6/1965 dan UU 7/1965 belum diterapkan; sebagian isi UU 2/2014 belum diterapkan.",
      links: [
        { href: "/uu/6/1965/", label: "Lihat UU 6/1965" },
        { href: "/uu/7/1965/", label: "Lihat UU 7/1965" },
        { href: "/uu/2/2014/", label: "Lihat UU 2/2014" },
      ],
    });
  });

  it.each([
    [["8"], "bunyi baru Pasal 8 belum terbaca"],
    [["5", "7"], "bunyi baru Pasal 5 dan Pasal 7 belum terbaca"],
    [["8", "10", "16", "18", "20"], "bunyi baru 5 pasal belum terbaca"],
  ])("names a few unreadable pasal and counts many: %j", (unreadable, said) => {
    expect(
      incompleteNotice({ ...complete, incomplete: true, unreadable })?.text
    ).toBe(`Teks ini belum lengkap: ${said}.`);
  });

  it("counts the amendments that are not here, and says no more than it knows", () => {
    expect(
      incompleteNotice({ ...complete, incomplete: true, missing: 2 })?.text
    ).toBe("Teks ini belum lengkap: 2 perubahan belum tersedia.");
    expect(incompleteNotice({ ...complete, incomplete: true })?.text).toBe(
      "Teks ini belum lengkap."
    );
  });
});
