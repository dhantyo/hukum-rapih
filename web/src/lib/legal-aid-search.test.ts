import { describe, expect, it } from "vitest";

import { matchingOrganisations } from "./legal-aid-search.ts";

const organisation = (name: string, address: string) => ({
  name,
  address,
  accreditation: "C",
  email: "",
  phones: [],
});

const organisations = [
  organisation("LBH MAWAR", "Jl. Melati No. 1, Kota Malang"),
  organisation("POS BANTUAN HUKUM MALANG", "Jl. Kenanga, Kepanjen"),
  organisation("LBH ANGGREK", "Jl. Melati No. 2, Surabaya"),
];

describe("finding a legal aid organisation in a province", () => {
  it.each([
    ["", ["LBH MAWAR", "POS BANTUAN HUKUM MALANG", "LBH ANGGREK"]],
    ["  malang ", ["LBH MAWAR", "POS BANTUAN HUKUM MALANG"]],
    ["lbh melati", ["LBH MAWAR", "LBH ANGGREK"]],
    ["melati  surabaya", ["LBH ANGGREK"]],
    ["jember", []],
  ])("%o finds %j", (typed, names) => {
    expect(
      matchingOrganisations(organisations, typed).map(({ name }) => name)
    ).toStrictEqual(names);
  });
});
