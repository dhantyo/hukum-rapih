/** What a column of a comparison of three or more versions is marked against: the first column is
 * the base, every other one is marked against the column on its left (`neighbourPairs`). */
export const columnBasis = (names: readonly string[], index: number) =>
  index === 0 ? "dasar perbandingan" : `dibanding ${names[index - 1]}`;

/** The note under the chooser: the rule `columnBasis` applies to every column. */
export const BASIS_RULE =
  "Kolom pertama adalah dasar; tiap kolom lain ditandai terhadap kolom di sebelah kirinya.";
