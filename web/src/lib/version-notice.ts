import type {
  NoticeView,
  StripVersion,
  VersionStripView,
} from "./document-view.ts";
import { afterLabel, tanggalSingkat } from "./labels.ts";
import { lawAddress, lawCompareUrl } from "./paths.ts";
import { isPresent } from "./text.ts";
import { originalLink } from "./version-pair.ts";

const MERGED_NOTE =
  "Teks tiap versi disusun otomatis dari undang-undang yang mengubahnya.";

const dated = (here: StripVersion) =>
  isPresent(here.date) ? tanggalSingkat(here.date) : undefined;

const newestOf = (strip: VersionStripView) =>
  strip.versions.findLast((point) => !point.missing && isPresent(point.href));

const noticeBetween = (
  strip: VersionStripView,
  comparable: boolean,
  here: StripVersion,
  newestHref: string,
  gone: boolean
) => {
  const last = gone ? "terakhir" : "terbaru";
  const newest = newestOf(strip);

  const latest = {
    href: lawAddress(newestHref, strip.base, true),
    label: `Lihat versi ${last}`,
  };

  if (here === strip.versions[0]) {
    return {
      kind: "original-text",
      text: "Teks asli",
      links: [latest],
    } satisfies NoticeView;
  }

  if (here === newest) {
    const original = comparable
      ? originalLink(strip.versions, (pair) => lawCompareUrl(strip.base, pair))
      : undefined;

    return {
      kind: "latest-version",
      text: [`Teks ${last}, ${afterLabel(here.label)}`, dated(here)]
        .filter(isPresent)
        .join(" · "),
      links: original
        ? [{ href: original.href, label: "Bandingkan dengan teks asli" }]
        : [],
      note: MERGED_NOTE,
    } satisfies NoticeView;
  }

  const compare =
    comparable && here.id !== undefined && newest?.id !== undefined
      ? {
          href: lawCompareUrl(strip.base, [here.id, newest.id]),
          label: `Bandingkan dengan versi ${last}`,
        }
      : undefined;

  return {
    kind: "older-version",
    text: `Versi ${isPresent(dated(here)) ? `${dated(here)} ` : ""}(${afterLabel(here.label)})`,
    links: compare ? [latest, compare] : [latest],
    note: MERGED_NOTE,
  } satisfies NoticeView;
};

/**
 * The notice of a reading page whose strip has merged texts (decision 0060): the base law's own
 * text ("Teks asli"), a merged text that is not the newest, or the newest one. A strip with no
 * merged text and a strip with no point being read have none. `comparable` is whether the page
 * may offer a comparison; `gone`, whether the law is no longer in force, whose newest text is
 * its last ("terakhir"), not a current one.
 */
export const stripNotice = (
  strip: VersionStripView,
  comparable: boolean,
  gone: boolean
) => {
  const here = strip.versions.find((point) => point.here);

  const newest = newestOf(strip);

  return strip.merged &&
    here !== undefined &&
    newest !== undefined &&
    (newest !== here || here !== strip.versions[0]) &&
    isPresent(newest.href)
    ? noticeBetween(strip, comparable, here, newest.href, gone)
    : undefined;
};
