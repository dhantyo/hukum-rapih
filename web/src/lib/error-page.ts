export type ErrorKind = "not-found" | "error";

/** What the one error page says for each case. The status code is set by the caller, not here. */
export const errorPage = {
  "not-found": {
    title: "Halaman tidak ditemukan",
    message: "Alamat yang Anda buka tidak ada, atau halamannya sudah dipindah.",
    toPeraturan: true,
  },
  error: {
    title: "Terjadi kesalahan",
    message:
      "Halaman ini tidak bisa ditampilkan. Coba lagi beberapa saat lagi.",
    toPeraturan: false,
  },
} as const satisfies Record<
  ErrorKind,
  { title: string; message: string; toPeraturan: boolean }
>;
