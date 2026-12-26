const ASKING = new Set(
  `apa apakah siapa kapan mana dimana bagaimana gimana berapa kenapa mengapa saja yang di ke dari dan
  atau untuk kalau jika bila saat ketika saya aku kami kita anda ia dia itu ini adalah ada akan bisa
  bisakah boleh bolehkah dapat harus wajib perlu punya mempunyai memiliki dengan tanpa pada dalam oleh
  atas sebagai agar supaya sudah belum tidak bukan tentang menurut undang pasal hukum aturan peraturan
  lama hari sih ya dong tolong jelaskan sebutkan secara lebih setelah sebelum sambil setiap seorang
  orang hal maksimal minimal cara`.split(/\s+/u)
);

const LEGAL_WORDS = new Map<string, readonly string[]>([
  ["menikah", ["perkawinan"]],
  ["nikah", ["perkawinan"]],
  ["cerai", ["perceraian"]],
  ["bercerai", ["perceraian"]],
  ["phk", ["pemutusan hubungan kerja"]],
  ["dipecat", ["pemutusan hubungan kerja"]],
  ["karyawan", ["pekerja"]],
  ["majikan", ["pengusaha", "pemberi kerja"]],
  ["pengusaha", ["pengusaha", "pemberi kerja"]],
  ["gaji", ["upah"]],
  ["sim", ["surat izin mengemudi"]],
  ["hukuman", ["dipidana"]],
  ["sanksi", ["sanksi", "dipidana"]],
  ["mencuri", ["pencurian"]],
  ["umur", ["umur", "usia"]],
  ["usia", ["usia", "umur"]],
  ["motor", ["sepeda motor"]],
  ["internet", ["sistem elektronik", "internet"]],
  ["mencemarkan", ["nama baik", "pencemaran"]],
  ["seminggu", ["minggu"]],
  ["pakai", ["mengenakan", "menggunakan"]],
  ["ppn", ["pajak pertambahan nilai"]],
  ["pt", ["perseroan terbatas", "perseroan"]],
  ["penjual", ["pelaku usaha"]],
  ["pembeli", ["konsumen"]],
]);

const NOT_WORD = /[^a-z0-9]+/u;
const ONLY_DIGITS = /^\d+$/u;
const PENALTY = /hukum|pidana|denda|sanksi|penjara|dilarang/u;
const AMOUNT = /berapa/u;

const PREFIX =
  /^(?:memper|menge|meng|meny|mem|men|me|penge|peng|pem|pen|per|pe|ber|ter|di|ke|se)(?=[a-z]{4})/u;

const SUFFIX = /(?:nya|kan|lah|an|i)$/u;
const MIN_ROOT = 4;

export interface SearchTerm {
  word: string;
  /** What to search for it: any one of these is a match. */
  alternatives: readonly string[];
}

export const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(NOT_WORD)
    .filter((word) => word !== "");

const isTelling = (word: string) =>
  word.length > 1 && !ASKING.has(word) && !ONLY_DIGITS.test(word);

/** "Berapa gaji karyawan?" -> gaji (upah), karyawan (pekerja): the words that say what the question is about. */
export const searchTerms = (question: string) =>
  [...new Set(wordsOf(question).filter(isTelling))].map(
    (word) =>
      ({
        word,
        alternatives: LEGAL_WORDS.get(word) ?? [word],
      }) satisfies SearchTerm
  );

/** The pairs of telling words that stand side by side in the question: "jam kerja", "harta bersama". */
export const wordPairs = (question: string) => {
  const words = wordsOf(question);

  return words.slice(1).flatMap((second, index) => {
    const first = words[index];

    return isTelling(first) && isTelling(second)
      ? [[first, second] as const]
      : [];
  });
};

/** Whether the question is about a penalty, so a pasal that sets one can be the answer. */
export const asksPenalty = (question: string) =>
  PENALTY.test(question.toLowerCase());

/** Whether the question asks for a number. */
export const asksAmount = (question: string) =>
  AMOUNT.test(question.toLowerCase());

const rootOf = (word: string) => {
  const stem = word.replace(PREFIX, "");
  const root = stem.replace(SUFFIX, "");

  return root.length >= MIN_ROOT ? root : stem;
};

/**
 * Whether `words` hold the term itself or another form of it ("dilaporkan", "laporan"). Pagefind
 * answers a word it has not indexed with words that only begin like it ("piala" finds "pialang"), so a
 * match is checked against the text.
 */
export const mentions = (words: readonly string[], term: SearchTerm) =>
  term.alternatives.some((alternative) => {
    if (alternative.includes(" ")) {
      return words.join(" ").includes(alternative);
    }

    const root = rootOf(alternative);

    return words.some((word) => word === alternative || rootOf(word) === root);
  });

const REFERENCE = /(?:pasal|ayat|nomor|tahun|angka)\s+\(?\d+[a-z]?\)?/giu;
const OPENING_NUMBER = /^\(\d+[a-z]?\)/u;
const NUMBER = /\d/u;

/** Whether a text states a number of its own, not only the number of an ayat, pasal or law. */
export const statesAmount = (text: string) =>
  NUMBER.test(text.replace(OPENING_NUMBER, "").replaceAll(REFERENCE, ""));
