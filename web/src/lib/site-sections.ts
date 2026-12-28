import { Router } from "../router.tsx";
import { slashed } from "./paths.ts";

const TRAILING_SLASH = /\/$/u;

/** The three ways to get help, which all stand under "Tanya" in the header: `HelpNav` lists them on each of their pages. */
export const helpSections = [
  { href: slashed(Router.paths.tanya), label: "Tanya AI" },
  { href: slashed(Router.paths["bantuan-hukum"]), label: "Bantuan gratis" },
  { href: slashed(Router.paths["kantor-hukum"]), label: "Kantor hukum" },
];

/** The sections of the site, in the order the header lists them. `covers` names the pages on which a section is the current one. */
export const siteSections = [
  { href: slashed(Router.paths.peraturan), label: "Peraturan" },
  { href: slashed(Router.paths.topik), label: "Topik" },
  {
    href: slashed(Router.paths.tanya),
    label: "Tanya",
    covers: helpSections.map(({ href }) => href),
  },
  { href: slashed(Router.paths.tentang), label: "Tentang" },
];

/** The footer's list: the header has no room for the pages on finding a lawyer on a phone. */
export const footerSections = [
  ...siteSections,
  {
    href: slashed(Router.paths["bantuan-hukum"]),
    label: "Bantuan hukum gratis",
  },
  { href: slashed(Router.paths["kantor-hukum"]), label: "Kantor hukum" },
];

/** Whether the page at `pathname` is the section at `href` or one below it. */
export const isWithin = (pathname: string, href: string) => {
  const section = href.replace(TRAILING_SLASH, "");

  return pathname === section || pathname.startsWith(`${section}/`);
};
