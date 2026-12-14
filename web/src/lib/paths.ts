export const slashed = (path: { toString: () => string }) => {
  const href = path.toString();

  return href.endsWith("/") ? href : `${href}/`;
};

export const lawUrl = (params: { nomor: string; tahun: string }) =>
  `/uu/${params.nomor}/${params.tahun}/`;

/** The page of a law's Lampiran ``number`` (from 1), and of its ``page`` (from 1) when it is
 * long; ``law`` is the law's path. */
export const lampiranUrl = (law: string, number: number, page = 1) =>
  `${law}lampiran/${number}/${page > 1 ? `${page}/` : ""}`;

export const draftChangesUrl = (
  draft: string,
  changes: { from: string; to: string }
) => `/ruu/${draft}/beda/${changes.from}...${changes.to}/`;
