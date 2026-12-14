# Research: how every kind of regulation is laid out (2026-12-13)

Groundwork for one Akoma Ntoso structure that fits every regulation type in `data/`, not only UU.
It reads the drafting law itself and says what each type, era and special kind must hold.
Nothing here is built or decided.

It adds to two docs and does not repeat them:

- [uu-grammar.md](uu-grammar.md): the parts of a UU, line by line, with what our laws do
  differently.
- [research-law-relations-2026-12.md](research-law-relations-2026-12.md): the hierarchy and
  every relation between regulations.

Sources, all read from the text store (`data/sources/text/`), no outside source:

| Key | Text |
|---|---|
| **L12 n** | UU 12/2011, Lampiran II "Teknik Penyusunan Peraturan Perundang-undangan", item n |
| **L13 n** | the same item as UU 13/2022 Pasal I angka 19 rewrites or adds it (`236c`, `111a`) |
| **L10 n** | UU 10/2004, Lampiran, item n (laws of 2004 to 2011) |
| UU 2/1950 | the RIS law on the Lembaran Negara and publication, Pasal 1-14 |
| also | UU 12/2011 body, UU 15/2019, UU 13/2022, Perpres 87/2014 |

Where L12 and L13 differ, L13 is in force. UU 15/2019 does not change Lampiran II.
"Not in the texts" means none of these says it. Then a rule is not invented here.

## 1. One skeleton for every type

Every regulation has the same six parts, in this order; the last two only "jika diperlukan" (L12 1).
Every template in BAB IV A-N of Lampiran II follows it:

```
Judul             kind, NOMOR … TAHUN …, TENTANG, name
Pembukaan         frasa, jabatan, Menimbang, Mengingat, [Dengan Persetujuan Bersama …], MEMUTUSKAN: Menetapkan: …
Batang tubuh      [Buku] Bab, Bagian, Paragraf, Pasal, ayat, list items
Penutup           perintah pengundangan, Disahkan/Ditetapkan, Diundangkan, Lembaran or Berita line
Penjelasan        PENJELASAN ATAS …, I. UMUM, II. PASAL DEMI PASAL          (own document: the Tambahan)
Lampiran          LAMPIRAN [I, II …], title block, content, signature   (zero or more)
```

The skeleton does not change. What changes by type is the words in it (section 2). By era, the
forms change too (section 5). Lampiran II applies the Pembukaan "mutatis mutandis" to Peraturan
DPR, MPR, DPD, Bank Indonesia, Menteri and "peraturan pejabat yang setingkat" (L12 60). UU 12/2011
Pasal 97 applies the whole technique to the Keputusan of 18 named offices, from the President
down to the Kepala Desa.

## 2. What changes by type

The text of each template is in L12 BAB IV. A blank cell means not stated for that type.

| Type | Jabatan line | Persetujuan line | Dasar hukum in the UUD | Signed | Promulgated by | Published in | Penjelasan |
|---|---|---|---|---|---|---|---|
| UU | `PRESIDEN REPUBLIK INDONESIA,` | `Dengan Persetujuan Bersama` DPR `dan` Presiden (L12 55) | from DPR: Pasal 20, 21; from the President: Pasal 5 ayat (1), 20; on DPD's proposal: Pasal 20, 22D ayat (1) (L12 29-31) | `Disahkan` | minister (see below) | LN, TLN (Pasal 82, 84) | always (L12 174) |
| Perppu | as UU | none (BAB IV G) | Pasal 22 ayat (1) (L12 34) | `Ditetapkan` | minister | LN (Pasal 82) | optional (L12 175) |
| PP | as UU | none | Pasal 5 ayat (2) (L12 37) | `Ditetapkan` | minister | LN, TLN | optional |
| Perpres | as UU | none | Pasal 4 ayat (1) (L12 38) | `Ditetapkan` | minister | LN | optional |
| Peraturan Menteri | `MENTERI … REPUBLIK INDONESIA,` | none | as UU, mutatis mutandis (L12 60) | `Ditetapkan` | minister for laws (BAB IV J) | Berita Negara (BAB IV J; Pasal 83) | optional |
| Perda Provinsi | `GUBERNUR (nama provinsi),` (L12 16) | DPRD Provinsi `dan` Gubernur (L12 56) | Pasal 18 ayat (6), the UU forming the province, the UU on regional government (L12 39) | `Ditetapkan` | Sekretaris Daerah (Pasal 86 ayat 3) | Lembaran Daerah, Tambahan (Pasal 86) | always (L12 174) |
| Perda Kabupaten/Kota | `BUPATI/WALIKOTA (nama …),` | DPRD `dan` Bupati/Walikota (BAB IV L) | as Perda Provinsi | `Ditetapkan` | Sekretaris Daerah | Lembaran Daerah | always |
| Peraturan Gubernur, Bupati, Walikota | no template | | | | Sekretaris Daerah | Berita Daerah (Pasal 86 ayat 2) | |
| Peraturan Desa | not in the texts | | | | | | |

Other differences that change what a parser meets:

- **Title.** Central types carry `REPUBLIK INDONESIA`; regional ones the region's name (L13 2).
  Example titles show the regional kinds `QANUN KABUPATEN ACEH JAYA` and `PERATURAN DAERAH KHUSUS
  PROVINSI PAPUA` (L12 4). The number is Arabic digits only (L13 2a). A bill has `RANCANGAN` on
  top (L13 4a).
- **Konsiderans.** UU and Perda: philosophical, sociological, juridical points, in that order
  (L12 19); L13 19 allows at most 2 points for each. PP: one point naming the pasal of the UU that
  orders it (L12 24). Perpres: one point naming the ordering pasal (L12 25), or the three
  elements when it uses the President's own power (L12 26). A Perda that only carries out a
  higher rule: one point (L12 27). A rule carrying out an omnibus law names the omnibus pasal
  (L13 27a).
- **Diktum of a Perda** drops `Provinsi` or `Kabupaten/Kota` from the name (L12 59).
- **Ketentuan pidana** only in UU and Perda (L12 117).
- **Unsigned within 30 days.** UU: `Undang-Undang ini dinyatakan sah berdasarkan ketentuan
  Pasal 20 ayat (5) …` (L12 170). Perda: `Peraturan Daerah ini dinyatakan sah.` (L12 171).
- **Who promulgates changed twice.** The L12 templates name the minister for law (L12 169 prints
  `MENTERI HUKUM DAN HAK ASASI MANUSIA`). UU 15/2019 Pasal I angka 13 moved Pasal 85 to the minister
  or head of the body for law-making. UU 13/2022 Pasal I angka 11 split it: the minister for
  the State Secretariat for UU, Perppu, PP and Perpres; the minister or head of the body for law-making
  for the rest. The L13 templates M and N print `MENTERI (yang menyelenggarakan urusan pemerintahan
  di bidang kesekretariatan negara),`. A parser that expects one minister's title in the
  pengundangan will miss later laws.

## 3. Penjelasan and Lampiran beyond the UU grammar

[uu-grammar.md](uu-grammar.md) has the title, `I. UMUM`, `II. PASAL DEMI PASAL`, `Cukup
jelas.` and the Lampiran heading. Added here:

- A Penjelasan "tidak boleh mengandung norma" (L13 176). It must not contradict, widen, narrow
  or repeat the body, repeat a definition, or hold a delegation (L12 186). So no element of
  a Penjelasan is a norm.
- Labels inside pasal demi pasal: `Ayat (1)`, `Huruf a` (L12 190, L13 190), `Lihat penjelasan
  Pasal …` (L13 190a), `Dihapus.` (L13 190b).
- An amending or omnibus law's Penjelasan nests one level deeper: `Pasal I` / `Angka 1` /
  `Pasal 1` / `Cukup jelas.` (L13 188-190 examples; UU 15/2019 prints it so).
- No template shows a Penjelasan for PP, Perpres, Permen or Perda, though L12 174 makes it
  mandatory for a Perda.
- A Lampiran is part of the rule only if the body says so (L12 192). It may hold "uraian, daftar,
  tabel, gambar, peta, dan sketsa", an open list (L12 193). Several are numbered `LAMPIRAN I`,
  `LAMPIRAN II` (L12 194). The title block sits top right, left-aligned (L12 195). The official
  signs the last page of each (L12 197). A Perppu enacted as UU, and a ratified treaty with its
  translation, are Lampiran by rule (L12 239-240).
- A defined term is capitalised in the norm, the Penjelasan and the Lampiran (L12 108).
- Changing a Lampiran: the change lists only what is changed, deleted or added, and the new
  Lampiran holds only that, for example `Perubahan alinea ketiga dalam halaman 120:` (L13 236c).
  So a changed Lampiran is a fragment, not a whole Lampiran.
- Not in the texts: how a Perda's Lampiran is signed, how tables or maps inside a Lampiran are
  numbered, and whether a Lampiran has a Penjelasan.

## 4. Changing and ending: forms beyond the UU grammar

[uu-grammar.md](uu-grammar.md) covers Pasal I/II amendments, `disisipkan`, `dihapus`, the Perppu
law and the ratification law. The relations research lists what each relation means. The
drafting law adds these forms:

| Form | Example | Item |
|---|---|---|
| Add after the last unit | `Setelah Pasal 13 ditambahkan 1 (satu) pasal, yakni Pasal 14 sehingga berbunyi sebagai berikut:`, likewise Buku, Bab, Bagian, Paragraf | L13 234a |
| Only the Penjelasan changes | `Penjelasan Pasal 5 huruf g diubah sebagaimana tercantum dalam penjelasan.` | L13 236a; UU 13/2022 Pasal I angka 1 |
| Body kept, Penjelasan changed | `Ketentuan Pasal 72 tetap, Penjelasan Pasal 72 diubah …` | UU 15/2019 Pasal I angka 12 |
| Pasal II with several items | `1.` … `4. Peraturan Pemerintah ini mulai berlaku …` | L13 233a |
| Earlier amenders listed | `… yang telah beberapa kali diubah dengan Undang-Undang: a. Nomor …; b. …` | L12 233 b |
| Withdrawn before in force | `ditarik kembali dan dinyatakan tidak berlaku` | L12 149, 226 |
| Revocation law of two pasal | `Pasal 1` `… dicabut dan dinyatakan tidak berlaku.` `Pasal 2` commencement | L12 227; BAB IV E, F |
| Revocation of a Perppu the DPR refused | `UNDANG-UNDANG … TENTANG PENCABUTAN PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG …`; UUD Pasal 5 ayat (1), 20, 22 ayat (3) | UU 12/2011 Pasal 52 ayat 5-8; L12 36 |
| Implementing rules kept | `dinyatakan masih tetap berlaku sepanjang tidak bertentangan …`; `… kecuali Pasal 5 sampai dengan Pasal 10` | L12 282-283 |

**Omnibus method** (added by UU 13/2022 to UU 12/2011 Pasal 64 ayat 1a-1b, 42A, 97A; L13 3a,
27a, 41a-d, 111a-k; templates M and N):

- One law holds three kinds of pasal: new matter, changes to other laws of the same rank, and
  revocations of them (L13 111b).
- One pasal lists the target laws with their LN and TLN (L13 111d). Then one pasal per target
  holds `Beberapa ketentuan dalam Undang-Undang Nomor … diubah sebagai berikut:` with numbered
  changes whose quoted pasal keep the target's own numbers (L13 111e, 111g-j). One pasal per
  revoked law (L13 111f).
- Template N nests this inside an amending law's Pasal I: an amendment of an amendment.
- What an omnibus law changed can be changed only through the omnibus law (Pasal 97A).
- Not in the texts: whether the omnibus law's own pasal numbers restart per target, and how a
  later rule cites a target's pasal as changed by the omnibus.

**Corrections.** Only before signing: technical writing errors in a bill approved by DPR and
President are fixed by the committee and the ministry (UU 12/2011 Pasal 72 ayat 1a-1b, Pasal 73,
as UU 13/2022 rewrites them; Penjelasan Pasal 72 ayat 1a lists what counts). No form for a Ralat
or corrected reissue after promulgation is in the texts, yet 1950 copies print one (section 5).

## 5. What changes by era

| Era | Form rules in force | What a law of the era looks like |
|---|---|---|
| 1945-1949 (Republik) | PP 1/1945 on promulgation and commencement; UU 1/1950 of the Yogyakarta state on the kinds and form of central rules. Both only named (UU 10/2004 Penjelasan I; Pasal 57 a), their texts are not in our data | old spelling and `Fatsal` (from [uu-grammar.md](uu-grammar.md), "Laws before 2004") |
| 1949-1950 (RIS) | UU 2/1950 Pasal 1-14 | below |
| 1950-1966 | UU 2/1950 and the Yogyakarta UU 1/1950 stay in force until UU 10/2004 Pasal 57 | as RIS; Penjelasan in part only (counts in [uu-grammar.md](uu-grammar.md)) |
| 1966-1999 | Inpres 15/1970, Keppres 188/1998: only named (UU 10/2004 Penjelasan I item 4); not in the texts | not in the texts; Penjelasan near-universal (counts in [uu-grammar.md](uu-grammar.md)) |
| 1999-2004 | Keppres 44/1999 on drafting technique: only named; not in the texts | not in the texts |
| 2004-2011 | UU 10/2004 and its Lampiran (L10) | as L12, with the differences listed below |
| 2011 on | UU 12/2011 Lampiran II (L12), from 2022 as UU 13/2022 changes it (L13) | sections 1-4 |

**The RIS form (UU 2/1950 Pasal 9-13; specimens UU 1/1950 and UU 2/1950):**

- Opening: `PRESIDEN REPUBLIK INDONESIA SERIKAT,` with no `DENGAN RAHMAT TUHAN YANG MAHA ESA`,
  then `Menimbang`, `Mengingat`, `Dengan persetujuan Dewan Perwakilan Rakyat (dan Senat …)`,
  `Memutuskan:` `Menetapkan :`.
- An emergency law (undang-undang darurat) must say in Menimbang that it is urgent, drops the
  persetujuan line, and is `Ditetapkan`. A PP has the same form without the urgency (Pasal 10-11).
- Closing: `Agar supaya setiap orang mengetahuinya, memerintahkan pengumuman …` (Pasal 12). The
  promulgation note is `Diumumkan di …` by the Minister of Justice (Pasal 6). The minister for the
  subject co-signs.
- If no date is set, a rule comes into force on the 30th day after promulgation (Pasal 13). So the
  date of commencement is not always printed.
- Specimens: `Pasal 1.` and `BAB II.` with a full stop; `Bagian 1.` in figures; ayat as `1.`,
  `(1).` and `(1)` within one law; list items `ke 1.`, `ke-1.`. A diktum can hold lettered clauses
  (`A. Mencabut …` `B. Menetapkan …`). The name and commencement may each have a Bab. There is no
  Penjelasan, no Tambahan and no LN-number line. After the closing comes `CATATAN` / `RALAT.`
  correcting a pasal, then `Kutipan: LEMBARAN NEGARA TAHUN 1950 YANG TELAH DICETAK ULANG`.

**L10 against L12: the differences that change structure** (each pair checked in both texts):

| Difference | L10 | L12 |
|---|---|---|
| Bab `Ketentuan Lain-lain` for matter that fits no group | none | L12 62-63 |
| Lampiran numbering, title block, signature | the body says it is part of the law, signed last page (L10 164) | L12 192-197 |
| Perda always has a Penjelasan | not said (L10 148) | L12 174 |
| Peraturan Menteri template | none | BAB IV J (so L10's Perda templates are J-K, L12's K-L) |
| Commencement pasal in the PP and Perpres templates | none in the template | present |
| Re-compiling a much-amended law | a Perpres with the compiled text in its Lampiran and a `KESATU`/`KEDUA`/`KETIGA` diktum (L10 200-201) | the rule kept, the template dropped (L12 238) |
| Insert numbers | `BAB IX A`, `Pasal 79 A` with a space (L10 196) | `BAB IXA`, `Pasal 128A` (L12 234) |

Most other parts are the same in both: Judul, Pembukaan order, `Dengan Persetujuan Bersama`,
unit marks, the four list levels, the order of groups, the closing formulas, the Penjelasan
title and parts, `Cukup jelas.`, revocation words, Perppu and treaty laws. The remaining
differences are wording (konsiderans order, dasar hukum per type, number words, typeface)
and do not change structure.

## 6. What the drafting law does not settle

The structure needs an answer here; the drafting law gives none:

- Peraturan Desa, and Peraturan Gubernur, Bupati and Walikota: no template.
- Penjelasan of a Perppu, PP, Perpres or Perda: allowed or required, never shown.
- A Ralat or corrected reissue after promulgation: printed in 1950 copies, no rule in the texts.
- Drafting rules from 1945 to 2004: the texts name them but do not hold them.
- Tables, maps and numbering inside a Lampiran.
- The numbering of an omnibus law's own pasal, and citations to a pasal it changed.

## 7. What this means for one Akoma Ntoso structure

For the plan, not decided:

- **One document shape for every type.** The six parts fit UU, Perppu, PP, Perpres, Permen and
  Perda alike. Type and era change the words the parser looks for, not the tree. A missing part
  (no persetujuan, no Penjelasan) is left out, never filled.
- **Vocabulary per type and era as data.** The jabatan, persetujuan, `Disahkan`/`Ditetapkan`,
  `Diundangkan`/`Diumumkan`, the minister's title and the Lembaran or Berita line are lists keyed by
  type and era, beside the line rules in `pipeline/src/hukum_rapih/pdf/lines.py`.
- **Penjelasan as its own component**, with nesting one level deeper for amending and omnibus
  laws, and no norms (L13 176).
- **Lampiran as components** that may be text, a table, a map, a Perppu, a treaty, or a change
  fragment (L13 236c).
- **Quoted structure.** An amendment, an omnibus target block and a Perppu in a Lampiran each hold
  another law's units with that law's numbers. They need their own numbering scope.
- **Notes outside the law.** The copy certification (`Salinan sesuai dengan aslinya`), the 1950
  `CATATAN` / `RALAT.` and the `Kutipan:` line are not law text. Keep them, marked as such.
- **Lettered diktum clauses** (`A. Mencabut …` `B. Menetapkan …`, 1950) and `KESATU`/`KEDUA`
  (Keputusan and the L10 re-compilation Perpres).
- **A date of commencement that is computed** (30 days after promulgation under UU 2/1950 Pasal
  13) must be marked as derived, never printed as if the law said it.

## 8. Findings for the data

- Two laws share the number UU 1/1950. Our `uu_1_1950` is the RIS law on the Mahkamah Agung. The
  Yogyakarta state's UU 1/1950 on the kinds and form of central rules is not in our data (no
  stored text has "jenis dan bentuk peraturan"). An id from the number alone cannot tell
  them apart. Recorded in [open-items.md](open-items.md).
- [uu-grammar.md](uu-grammar.md) gives the minister's title of L12 169 for every UU; from 2019 the
  promulgating minister changed (section 2). Noted there.
