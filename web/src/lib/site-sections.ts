import { Router } from "../router.tsx";
import { slashed } from "./paths.ts";

/** The sections of the site, in the order the header and the footer list them. */
export const siteSections = [
  { href: slashed(Router.paths.peraturan), label: "Peraturan" },
  { href: slashed(Router.paths.topik), label: "Topik" },
  { href: slashed(Router.paths.tanya), label: "Tanya" },
  { href: slashed(Router.paths.tentang), label: "Tentang" },
];
