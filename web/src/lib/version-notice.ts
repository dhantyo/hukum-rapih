import type {
  NoticeView,
  StripVersion,
  VersionStripView,
} from "./document-view.ts";
import { afterLabel, tanggalSingkat } from "./labels.ts";
import { lawAddress, lawCompareUrl } from "./paths.ts";
import { isPresent } from "./text.ts";

const noticeBetween = (
  strip: VersionStripView,
  comparable: boolean,
  here: StripVersion,
  newest: StripVersion & { href: string }
) => {
  const latest = {
    href: lawAddress(newest.href, strip.base, true),
    label: "Lihat versi terbaru",
  };

  if (here === strip.versions[0]) {
    return {
      kind: "original-text",
      text: "Teks asli",
      links: [latest],
    } satisfies NoticeView;
  }

  const compare =
    comparable && here.id !== undefined && newest.id !== undefined
      ? {
          href: lawCompareUrl(strip.base, [here.id, newest.id]),
          label: "Bandingkan dengan versi terbaru",
        }
      : undefined;

  return {
    kind: "older-version",
    text: `Versi ${isPresent(here.date) ? `${tanggalSingkat(here.date)} ` : ""}(${afterLabel(here.label)})`,
    links: compare ? [latest, compare] : [latest],
  } satisfies NoticeView;
};

/**
 * The notice of a reading page whose strip has merged texts (decision 0060): the base law's own
 * text ("Teks asli") or a merged text that is not the newest. The newest merged text, a strip with
 * no merged text and a strip with no point being read have none. `comparable` is whether the page
 * may offer a comparison.
 */
export const stripNotice = (strip: VersionStripView, comparable: boolean) => {
  const here = strip.versions.find((point) => point.here);

  const newest = strip.versions.findLast(
    (point) => !point.missing && isPresent(point.href)
  );

  return strip.merged &&
    here !== undefined &&
    newest !== undefined &&
    newest !== here &&
    isPresent(newest.href)
    ? noticeBetween(strip, comparable, here, { ...newest, href: newest.href })
    : undefined;
};
