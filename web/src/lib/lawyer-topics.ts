import * as v from "valibot";

export const lawyerTopic = v.picklist([
  "keluarga-dan-waris",
  "pidana",
  "badan-usaha",
  "ketenagakerjaan",
  "tanah-dan-properti",
  "kekayaan-intelektual",
  "sengketa",
  "utang-dan-kepailitan",
  "pajak",
  "konsumen",
  "imigrasi",
  "investasi-asing",
  "teknologi-dan-data",
]);

export type LawyerTopic = v.InferOutput<typeof lawyerTopic>;

/** The kinds of problem a law firm is found by (decision 0107), as the page and the chat name them. */
export const LAWYER_TOPICS: Record<LawyerTopic, string> = {
  "keluarga-dan-waris": "Keluarga dan waris",
  pidana: "Pidana",
  "badan-usaha": "Usaha dan perusahaan",
  ketenagakerjaan: "Ketenagakerjaan",
  "tanah-dan-properti": "Tanah dan properti",
  "kekayaan-intelektual": "Merek dan hak cipta",
  sengketa: "Sengketa perdata",
  "utang-dan-kepailitan": "Utang dan kepailitan",
  pajak: "Pajak",
  konsumen: "Konsumen",
  imigrasi: "Imigrasi",
  "investasi-asing": "Investasi asing",
  "teknologi-dan-data": "Teknologi dan data",
};

/** Everyday words for each kind of problem, for a reader who does not know its legal name. */
export const LAWYER_TOPIC_EXAMPLES: Record<LawyerTopic, string> = {
  "keluarga-dan-waris": "Cerai, hak asuh anak, warisan",
  pidana: "Penipuan, penggelapan, laporan polisi",
  "badan-usaha": "Mendirikan PT, izin usaha, kontrak",
  ketenagakerjaan: "PHK, upah, kontrak kerja",
  "tanah-dan-properti": "Sertifikat, jual beli, sewa",
  "kekayaan-intelektual": "Daftar merek, karya ditiru",
  sengketa: "Ingkar janji, ganti rugi, gugatan",
  "utang-dan-kepailitan": "Penagihan, cicilan macet, pailit",
  pajak: "Pemeriksaan, keberatan, denda",
  konsumen: "Barang rusak, layanan mengecewakan",
  imigrasi: "Visa, izin tinggal, tenaga asing",
  "investasi-asing": "Mendirikan PT PMA, modal asing",
  "teknologi-dan-data": "Data pribadi, aplikasi, situs",
};

export const lawyerTopicOptions = lawyerTopic.options.map((topic) => ({
  value: topic,
  label: LAWYER_TOPICS[topic],
}));
