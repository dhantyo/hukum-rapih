import type * as v from "valibot";

import type { NoticeView } from "./document-view.ts";
import type { unreadChange } from "./schemas.ts";

type UnreadChange = v.InferOutput<typeof unreadChange>;

const named = ({ label, subject, enactedBy }: UnreadChange) =>
  `${label} tentang ${subject}${enactedBy === undefined ? "" : ` (ditetapkan dengan ${enactedBy})`}`;

/**
 * The warning above a law's newest text when omnibus laws changed it and their changes are not in
 * the text yet (Cipta Kerja; decision 0083), with a link to the pasal of each that makes them; none
 * when there are none.
 */
export const unreadNotice = (changes: readonly UnreadChange[] | undefined) =>
  changes === undefined || changes.length === 0
    ? undefined
    : ({
        kind: "unread-changes",
        text: `Teks ini belum memuat perubahan oleh ${changes.map(named).join(" dan ")}.`,
        links: changes.flatMap(({ href, label, pasal }) =>
          href === undefined
            ? []
            : [{ href, label: `Lihat Pasal ${pasal} ${label}` }]
        ),
      } satisfies NoticeView);
