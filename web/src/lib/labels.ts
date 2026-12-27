import type { Change } from "./change.ts";
import type { VersionChoice } from "./compared-pasal.ts";
import { SITE_JENIS } from "./schemas.ts";
import type { SiteJenis } from "./schemas.ts";
import { isPresent } from "./text.ts";

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** What each kind of law with pages on the site (`SITE_JENIS`) is called in full and in a citation. */
export const JENIS = {
  uud: { label: "Undang-Undang Dasar", cite: "UUD" },
  "uud-perubahan": {
    label: "Perubahan Undang-Undang Dasar",
    cite: "Perubahan UUD",
  },
  uu: { label: "Undang-Undang", cite: "UU" },
  perppu: {
    label: "Peraturan Pemerintah Pengganti Undang-Undang",
    cite: "Perppu",
  },
  pp: { label: "Peraturan Pemerintah", cite: "PP" },
  perpres: { label: "Peraturan Presiden", cite: "Perpres" },
} as const satisfies Record<SiteJenis, { label: string; cite: string }>;

const ORDINALS = ["", "Pertama", "Kedua", "Ketiga", "Keempat"];

/** A law's citation, as the pipeline's `short_cite` writes it: "UU 4/2009"; the UUD has no number
 * ("UUD 1945") and its amendments are cited by their order ("Perubahan Kedua UUD 1945"). */
export const citeLaw = (
  jenis: SiteJenis,
  number: string | undefined,
  year: string
) => {
  if (jenis === "uud") {
    return `${JENIS.uud.cite} ${year}`;
  }

  const ordinal = ORDINALS[Number(number)];

  return jenis === "uud-perubahan" && isPresent(ordinal)
    ? `Perubahan ${ordinal} ${JENIS.uud.cite} 1945`
    : `${JENIS[jenis].cite} ${number ?? ""}/${year}`;
};

const GONE = new Set(["dicabut", "tidak_berlaku"]);

/** Whether a law's status key says that it is no longer in force. */
export const isGone = (status: string | null | undefined) =>
  GONE.has(status ?? "");

/** The citation of each kind of law in lower case ("uu"): the word that opens "UU 4/2009" and is on nearly every record of its kind. */
export const CITE_WORDS = new Set(
  SITE_JENIS.map((jenis) => JENIS[jenis].cite.toLowerCase())
);

const SHORT_MONTHS = MONTHS.map((name) => name.slice(0, 3));

const dateIn = (date: string, months: readonly string[]) => {
  const [year, month, day] = date.split("-");

  if (month === undefined || month === "") {
    return year;
  }

  const name = months[Number(month) - 1];

  return day === undefined || day === ""
    ? `${name} ${year}`
    : `${Number(day)} ${name} ${year}`;
};

/** "2026-11-19" -> "19 November 2026", "2023-05" -> "Mei 2023", "2008" -> "2008". */
export const tanggal = (date: string) => dateIn(date, MONTHS);

/** The same date with the month cut to three letters ("Agustus" -> "Agu"): "2008-03-31" -> "31 Mar 2008". */
export const tanggalSingkat = (date: string) => dateIn(date, SHORT_MONTHS);

export const PROVENANCE = {
  official: {
    label: "Resmi",
    hint: "Diunduh dari situs resmi lembaga negara.",
  },
  archive: {
    label: "Arsip",
    hint: "Salinan dari arsip web; berkas aslinya sudah tidak tersedia di situs resmi.",
  },
  media: {
    label: "Media",
    hint: "Salinan yang beredar lewat media, bukan dari situs resmi.",
  },
  leak: {
    label: "Bocoran",
    hint: "Dokumen tidak resmi; keasliannya belum dapat dipastikan.",
  },
  none: {
    label: "Belum ditemukan",
    hint: "Versi ini diketahui ada, tetapi berkasnya belum ditemukan.",
  },
} as const;

export const provenanceKey = (
  provenance: "official" | "archive" | "media" | "leak" | null | undefined
) => provenance ?? "none";

const docTypes = new Map([
  ["draft", "Draf RUU"],
  ["draft-final", "Draf RUU Final"],
  ["naskah-akademik", "Naskah Akademik"],
  ["naskah-urgensi", "Naskah Urgensi"],
  ["dim", "Daftar Inventaris Masalah (DIM)"],
  ["surat-presiden", "Surat Presiden"],
  ["laporan-komisi", "Laporan Komisi"],
  ["tanggapan-pemerintah", "Tanggapan Pemerintah"],
  ["pandangan-mini-fraksi", "Pandangan Mini Fraksi"],
  ["risalah-rapat", "Risalah Rapat"],
  ["laporan-singkat", "Laporan Singkat"],
  ["bahan-narasumber", "Bahan Narasumber"],
  ["dokumen-pendukung", "Dokumen Pendukung"],
]);

const stages = new Map([
  ["surat_presiden", "Surat Presiden"],
  ["penyusunan_bkd", "Penyusunan oleh Badan Keahlian DPR"],
  ["penyusunan", "Penyusunan"],
  ["penetapan_usul_dpr", "Penetapan usul DPR"],
  ["dim_pemerintah", "DIM Pemerintah"],
  ["pembicaraan_tingkat_i", "Pembicaraan Tingkat I"],
  ["pembicaraan_tingkat_ii", "Pembicaraan Tingkat II (Rapat Paripurna)"],
  ["pengesahan", "Pengesahan"],
  ["pengundangan", "Pengundangan"],
]);

/** "draft-final" -> "Draf RUU Final"; a type with no label is shown as it is. */
export const docTypeLabel = (type: string) => docTypes.get(type) ?? type;

/** "Draf RUU (Mei 2023)": a draft document as the comparison names it. */
export const draftVersionName = (document: { type: string; date: string }) =>
  `${docTypeLabel(document.type)} (${tanggal(document.date)})`;

/** "pembicaraan_tingkat_i" -> "Pembicaraan Tingkat I"; a stage with no label is shown as it is. */
export const stageLabel = (stage: string) => stages.get(stage) ?? stage;

/** What a bill's pair file says of a pasal beyond how its words changed, as a short tag. */
export const TAGS = {
  renumbered: { label: "nomor berubah" },
  moved: { label: "dipindah" },
  weak: {
    label: "kemiripan rendah",
    hint: "Dicocokkan otomatis berdasarkan isi; kemiripannya rendah, periksa kedua teks.",
  },
} as const;

export const STATUS = {
  same: "Tidak berubah",
  mod: "Diubah",
  ins: "Baru",
  del: "Dihapus",
} as const satisfies Record<Change, string>;

/** A version as a column heading names it: its name and, when known, its date. */
export const versionName = (version: VersionChoice) =>
  isPresent(version.date)
    ? `${version.label} · ${tanggal(version.date)}`
    : version.label;

const AFTER = /^Setelah(?= )/u;

/** A merged version's label inside a sentence: "Setelah UU 3/2020" -> "setelah UU 3/2020". Page chrome: the record's words stay. */
export const afterLabel = (label: string) => label.replace(AFTER, "setelah");

/** A strip row's first line: "Setelah UU 3/2020" -> "Teks setelah UU 3/2020"; any other label ("Teks asli") as the record gives it. */
export const textLabel = (label: string) =>
  AFTER.test(label) ? `Teks ${afterLabel(label)}` : label;
