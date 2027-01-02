# Parser rules

Every rule the UU parser applies today (parser v21), where it lives and which test covers it.
Groundwork for the rewrite of `pipeline/src/hukum_rapih/pdf/structure.py`; the structure the
rules aim at is in [uu-grammar.md](uu-grammar.md).

Sources: the `PARSER_VERSION` comment and `git log -p` of `pdf/structure.py` and
`pdf/extract.py`, [parser-review-2026-11.md](parser-review-2026-11.md), the tests in
`pipeline/tests/`, and the code of `pdf/structure.py`, `pdf/extract.py`, `pdf/edges.py` and
`closing.py`. Laws are the ones that caused the rule. Tests are `file::function` in
`pipeline/tests/`; **new** marks a test added with this inventory. Ref = the rule exists because
of citations in the text (see [Citations](#citations)).

## Counts

| Layer | Rules | No test before | Tests added |
|---|---:|---:|---:|
| Page cleanup (`pdf/extract.py`, `pdf/edges.py`) | 26 | 2 | 2 |
| Line classification (`pdf/lines.py`) | 26 | 8 | 8 |
| Structure (`pdf/structure.py` `TABLE`) | 40 | 7 | 6 |
| Closing fields (`closing.py`) | 12 | 2 | 2 |
| **All** | **104** | **19** | **18** |

S17's test pins what it does today, which is a defect ([Known gaps](#known-gaps), G4). Three
more tests are `xfail(strict=True)`: they state what the rewrite must do and fail until it does.

## Page cleanup

PDF pages to cleaned printed lines, before anything is classified.

| ID | Rule | Cause | Code | Test |
|---|---|---|---|---|
| P1 | Printed lines rebuilt from word positions: words whose centres are within half a line height are one line | BPK stores justified text one word per line (v5) | `extract.rows`, `row_boxes` | `test_page_furniture::test_words_on_one_printed_line_are_joined` |
| P2 | Characters printed in white are left out | UU 29/2007 (v7) | `extract.visible` | `test_page_furniture::test_white_text_is_left_out` |
| P3 | A page covered by a picture (> 60%) is a scan and read with our OCR, not its text layer | UU 5/2026 (v6) | `extract.is_scan`, `page_lines` | `test_ocr::test_scans_are_read_with_ocr_when_available`, `test_typed_pages_are_not_ocrd` |
| P4 | OCR engine Indra, then Tesseract, then the PDF's own layer, said in the warnings | decision 0012 (v14) | `extract.page_lines` | `test_ocr::test_scans_fall_back_to_the_text_layer_without_tesseract` |
| P5 | Scanned pages: rows down to the page number and from the `SK No` serial down are header and footer | UU 100/2024 (v16) | `edges.edge_rows` | `test_edges::test_page_2_header_down_to_the_number_and_footer_are_cut_by_position`, `test_number_read_with_variations` |
| P6 | Position cut only in a known layout: number and serial on at least half of pages 2+ | Perda, Peraturan BPK lose nothing | `edges.detect_layout` | `test_edges::test_layout_is_detected_from_pages_2_plus_only`, `test_other_regulations_drop_nothing_by_position` |
| P7 | Page 1: letterhead lines above the title and a `SALINAN` stamp beside the crest | UU 100/2024, Perpres 46/2026 | `edges.edge_rows`, `_letterhead` | `test_edges::test_page_1_letterhead_and_footer_are_cut_but_the_enacting_formula_stays`, `test_salinan_stamp_beside_the_crest_is_cut_but_not_the_word_in_the_body` |
| P8 | A page-turn word is cut by position only right above the serial | UU 100/2024 | `edges.edge_rows` | `test_edges::test_page_turn_needs_the_serial_below_it`, `test_body_line_ending_in_dots_above_the_serial_stays` |
| P9 | After a position cut, the text rules for the running header are off (the enacting formula stays) | UU 100/2024 | `extract._clean_page(header_cut)` | `test_edges::test_uu_100_2024_header_and_footer_never_reach_the_text` |
| P10 | peraturan.go.id banner `Teks tidak dalam format asli…` removed | old UU from peraturan.go.id (2026-11-21) | `extract.NOISE_RE` | **new** `test_page_furniture::test_peraturan_go_id_banner_is_dropped` |
| P11 | OCR's stray bar at a line's start or end | UU 2/2021, 24/2022 | `extract._strip_edges` | `test_page_furniture::test_ocr_serials_and_bars` |
| P12 | Page number or serial printed level with a text line, cut from its end or start; a serial or site watermark before page-turn words (`SK No 081129 A Pasal 72 . ..`) is cut with them | UU 20/2023, 6/2021, 36/2014; 2026-12-23: PP 108/2021, PP 10/2011 (v36) | `extract.EDGE_NOISE_RE`, `LEAD_NOISE_RE` | `test_page_furniture::test_page_numbers_and_serials_on_a_text_line`, `test_a_serial_or_watermark_before_the_page_turn_words_goes_with_them` |
| P13 | Short crest fragments above the running header, only there | UU 18/2025 (v7) | `extract._clean_page` | `test_page_furniture::test_crest_fragments_above_the_header_only` |
| P14 | DPR signature boxes in the header zone (`PDIP`, `FPG` …) | DPR "draft final" RUU | `extract.HEADER_TOKENS` | `test_structure::test_headers_and_page_numbers_removed` |
| P15 | Page numbers and lone `-` in the header zone (split `-` / `3` / `-`) | UU 2/1957, 19/1997 (v5) | `extract.PAGE_NO_RE`, `_clean_page` | `test_page_furniture::test_page_turn_words_and_split_page_numbers_are_dropped` |
| P16 | Running header `PRESIDEN` / `REPUBLIK INDONESIA` and OCR variants, pages 2+ | Pasal.id rules (v2) | `extract.RUNNING_HEADER_RE` | `test_structure::test_page_headers_and_numbers_removed_after_page_one` |
| P17 | `SALINAN` stamp in page 1's header zone | peraturan.go.id PDFs | `extract._clean_page` | `test_structure::test_page_headers_and_numbers_removed_after_page_one` |
| P18 | Never content, anywhere: `SK No` serials, site URLs, gazette header `2022, No.4`, browser print header and footer | Pasal.id; UU 19/2003 (v9) | `extract.NEVER_CONTENT_RE` | `test_page_furniture::test_browser_print_header_and_footer_are_not_content`, `test_ocr_serials_and_bars`; `test_structure::test_page_headers_and_numbers_removed_after_page_one` |
| P19 | Never content: `Halaman 2 dari 10`, `3 of 12`, government site marks (`SITE`: djpp or a bare `depkumham.go.id`, `www.bphn.go.id`, a `jdih.*.go.id` stamp; alone, several on one line, or with the ditjen mark), `file:///` paths | Pasal.id rules; 2026-11-28: UU 9/1976, UU 8/1981 kept them glued to `Cukup jelas.`; 2026-12-23: PP 10/2011 (40 bare marks), UU 71/1958 to UU 80/1958 (`www.bphn.go.id`, v36) | `extract.NEVER_CONTENT_RE` | **new** `test_page_furniture::test_print_and_site_marks_are_dropped_anywhere_on_a_page` |
| P20 | Trailing page numbers and dashes in the footer | peraturan.go.id PDFs | `extract._clean_page` | `test_structure::test_page_headers_and_numbers_removed_after_page_one` |
| P21 | Page-turn words (`Pasal 2…`, `Pasal 2. …`, `d. bahwa . . .`) in a page's last 2 lines | UU 25/1956 (v5); 2026-12-23: UU 1/1962 `Pasal 2. …` (v35) | `extract.is_page_turn`, `CATCHWORD_ZONE` | `test_page_furniture::test_page_turn_words_and_split_page_numbers_are_dropped` |
| P22 | A long dot run is a form's dot leader, not a page-turn | UU 12/1953 | `extract.is_page_turn` | `test_page_furniture::test_form_dot_leaders_are_not_page_turn_words` |
| P23 | A page-turn word anywhere when a line within 3 starts with its words | UU 19/2001, 12/1964, 1/2009 | `extract.clean_lines`, `_announces` | `test_page_furniture::test_page_turn_words_in_the_middle_of_a_pdf_page`, `test_page_turn_word_just_after_its_heading` |
| P24 | A page-turn printed at the end of a text line is cut | UU 1/2009 | `extract._cut_page_turn_tail` | `test_page_furniture::test_page_turn_on_the_same_line_as_text` |
| P25 | Misread words of scanned pages corrected when the spell check is confident, after cleanup | decision 0013 (v15) | `extract.clean_lines`, `ocr_fix.fix_lines` | `test_ocr_fix.py` |
| P26 | Further PDFs of the same law (a separate Penjelasan, a treaty, decision 0023) read after it, each cleaned on its own; where each starts goes on to the structure (S34) | UU 19/2003 (v9), UU 13/2014 (v20) | `structure.parse_pdf(extra)`, `structure.parse_files` | `test_penjelasan::test_separate_penjelasan_pdf_is_read_after_the_law`, `test_joined_files.py` |
| P27 | A page that starts a pasal again from its heading, repeating word for word what the page before printed of it (a retyped page, or a page scanned twice), replaces that copy | 2026-12-24: UU 9/1990 (v38), Pasal 9 on its retyped page 5 and its last page scanned twice; the only file of the text store it changes | `extract._drop_restarted_pasal` | `test_page_furniture::test_a_page_that_starts_a_pasal_again_replaces_the_copy_before_it` |
| P28 | A Lampiran heading (`LAMPIRAN II`) printed where a scan's other pages have their number is not a page header and stays | 2026-12-25: 46 joined files, PP 9/2024 (v41) | `extract.Page.cut`, `LAMPIRAN_HEAD_RE` | `test_page_furniture::test_a_lampiran_heading_in_the_page_numbers_place_is_kept` |
| P29 | A region's JDIH stamp (`http://jdih.pemalangkab.go.id/`, twice on a line, or as OCR reads it: `jdih.pemalangkab.go.id! 8`) is never content; a sentence that names the site stays | 2026-12-28: Perda Kab. Pemalang 1/2012, 5/2022 | `extract.REGION_SITE` | `test_page_furniture::test_the_jdih_stamp_of_a_region_is_dropped`, `test_a_sentence_that_names_a_jdih_site_stays` |
| P30 | A heading announced with a longer run of dots than P22 allows (`BAB XIII………………`) is a page-turn when that heading stands within 3 lines; at the foot of a page so is a line after a slash (`/b. bahwa…………`) | 2026-12-28: Perda Kab. Batanghari 18/2013 | `extract.HEADING_TURN_RE`, `SLASH_TURN_RE` | `test_page_furniture::test_a_heading_announced_with_a_long_run_of_dots_is_a_page_turn` |
| P31 | Two printed pages on one landscape sheet are read one after the other, not across; a booklet laid out for folding (`-16-` beside page 1, `-2-` beside `-15-`) is put in the order of its page numbers. Only when at least half of a file's pages are such sheets and both halves hold lines of prose, few of figures, so a wide table is read across, also one on page after page (Perda Kab. Tegal 7/2025) | 2026-12-28: Perda Kab. Tegal 16/2009, Perda Kab. Bone 26/2009 (15 pasal, none read before) | `spreads.py`, `extract.printed_pages` | `test_spreads.py` |
| P32 | The words of a page the PDF turns (`/Rotate`) are taken where a reader sees them; read where the unturned page has them, its lines ran across the print | 2026-12-28: Perda Kab. Magelang 6/2008, Perda Kab. Buton 32/2011 (no pasal read before) | `extract.upright` | `test_spreads::test_a_page_the_pdf_turns_is_read_as_a_reader_sees_it` |

## Line classification

What a single line is, read from its text alone: the registry in `pdf/lines.py` (rewrite step
1, done). Each entry carries its ids, the law that caused it and its test; Code names the entry:
`JOIN_PASAL` and `REPAIRS` (in `normalise`) repair heading lines, and one `RULES` entry per
`Kind` classifies a line, with the fields it captured. `classify` returns every class a line
matches; the structure layer picks the one that counts. Each class also has example lines, printed
in the law named where there is one, in `test_line_classes::test_a_line_is_of_its_class_with_its_fields`.

| ID | Rule | Ref | Cause | Code | Test |
|---|---|---|---|---|---|
| L1 | `Pasal` alone on a line joined with the number below | | scans, UU 18/2025 (v5) | `JOIN_PASAL` | `test_headings::test_pasal_number_on_its_own_line` |
| L2 | OCR letters for digits in a heading number: `Pasal S1`, `Pasal 1lA`; a speck after the word, `Pasal. 1`; `Pasal l` or `Pasal !` alone is Pasal 1 when the next heading is `Pasal 2` (before `Pasal Il`, `Pasal l` is a misread I) | | UU 12/2022 (v12); 2026-12-24: PP 46/1974, PP 46/2005, UU 2/1968 (v37); 2026-12-27: UU 5/1999 (v43) | `REPAIRS` L2; `_lone_l` | `test_headings::test_ocr_letters_for_digits_and_spaced_marks_in_headings`, `test_a_misread_first_pasal_heading_is_read_by_the_next_heading` |
| L3 | OCR specks around a Pasal heading dropped, but `Pasal 5,` and `Pasal 5;` stay: a reference broken onto its own line | yes | UU 135/2024, 29/2024, 11/2022 (v10-12) | `REPAIRS` L3 | `test_headings::test_ocr_speck_before_a_pasal_heading` |
| L4 | A heading's full stop dropped: `Pasal 1.`, `BAB I.`, `BAGIAN II.` | | UU 25/1956, 6/1964 (v5) | `REPAIRS` L4 | `test_headings::test_headings_with_a_full_stop_and_old_numbering` |
| L5 | `PasalI`, `PASAL 3`, `Pasal12` read as `Pasal N` | | OCR, UU 18/2025 (v7) | `REPAIRS` L5 | **new** `test_headings::test_ocr_glued_or_capital_pasal_heading_is_read_as_pasal_n` |
| L31 | A heading word the OCR misread, alone on the line with its number: `Pasai I`, `Pasai 385`, `Pasa! 502`, `Fasal 521`, `Psal 3` | | 2026-12-24: PP 22/2021 (v40): two such headings near each other made Pasal 385 to 534 text of Pasal 384 | `REPAIRS` L31, applied first; `MISREAD_PASAL_RE` | `test_headings::test_a_misread_pasal_heading_does_not_swallow_the_pasal_after_it` |
| L6 | `BAB` + Roman number | | all | `Kind.BAB` | `test_headings::test_headings_with_a_full_stop_and_old_numbering` |
| L7 | `Bab Pertama`, `Bab Kedua` … (ordinal in words) | | 1950s (v5) | `Kind.BAB`; `structure.ORDINAL` | **new** `test_headings::test_bab_numbered_in_words` |
| L8 | `Bagian Kesatu`, `BAGIAN II` | | all; Roman in the 1950s (v5) | `Kind.BAGIAN` | **new** `test_headings::test_bagian_and_paragraf_have_one_title_line_and_need_a_bab` |
| L9 | `Paragraf 1` | | all | `Kind.PARAGRAF` | **new** `test_headings::test_bagian_and_paragraf_have_one_title_line_and_need_a_bab` |
| L10 | `Pasal` + Arabic number with an optional capital (`128A`) or a Roman number, the whole line | | all | `Kind.PASAL` | `test_structure::test_structure` |
| L11 | Ayat `(n)` at a line start | | all | `Kind.AYAT` | `test_structure::test_cross_reference_is_not_a_heading` |
| L12 | List markers `a.` and `1.` at a line start | | all | `Kind.LIST_ITEM` | `test_structure::test_hyphen_join_and_nesting` |
| L13 | Preamble labels `Menimbang`, `Mengingat`, `Mendengar`, `Memperhatikan`, `Menetapkan`, `MEMUTUSKAN`, `Dengan persetujuan (bersama)` | | all; `Mendengar`, `Memperhatikan` 2026-12-14: Perppu 44/1960 (v24); a colon misread as `.` or `1` before `a.` goes with the head, 2026-12-20: UU 62/2024, UU 9/2023 (v34) | `Kind.PREAMBLE` | `test_headings::test_preamble_lists_on_the_label_line_and_after_a_colon`, `test_headings::test_a_misread_colon_after_the_head_does_not_hide_the_first_point`, `test_pembukaan::test_mendengar_opens_its_own_part_after_mengingat` |
| L14 | `DENGAN RAHMAT TUHAN YANG MAHA ESA` and `PRESIDEN REPUBLIK INDONESIA,` are preamble, not title; so is `Presiden Republik Indonesia,` in small letters, with its comma (2026-12-14: UU 7/1951) | | all | `Kind.OPENING` | **new** `test_headings::test_enacting_formula_lines_are_preamble_not_title` |
| L15 | Crest caption (`PRESIDEN`, `REPUBLIK INDONESIA`, `SALINAN`) is not the title | | UU 6/1964 (v5) | `Kind.CREST_CAPTION` | `test_headings::test_crest_caption_is_not_the_title` |
| L16 | Penjelasan heading: `PENJELASAN [ATAS] [citation]`, `PENDJELASAN`, `MEMORI PENJELASAN`, letter-spaced `P E N J E L A S A N`, a final dot, `No.` | | UU 1/1945, 3/1949, 4/1956, 6/1967 (v3, v7); UU 9/1990 (v22) | `Kind.PENJELASAN` | `test_penjelasan::test_penjelasan_heading_with_a_full_stop`, `test_penjelasan_with_lettered_sections`, `test_spaced_penjelasan_heading_after_a_copy_certification`; `test_structure::test_old_spelling_closing_and_penjelasan` |
| L17 | `PENJELASAN UMUM` on one line opens Penjelasan and Umum | | UU 25/1956 (v5) | `Kind.PENJELASAN_UMUM` | `test_penjelasan::test_penjelasan_umum_on_one_line` |
| L18 | `I. UMUM`, `A. PENJELASAN UMUM.`, OCR `1. UMUM`; `II. PASAL DEMI PASAL`, `B. …`; a colon may end them (`I. UMUM:`, 2026-12-28: UU 12/1969, PP 22/1967) | | UU 6/1967, 2/2025 (v8) | `Kind.PENJELASAN_PART` | `test_penjelasan::test_penjelasan_with_lettered_sections`, `test_penjelasan_after_the_copy_certification_is_kept` |
| L19 | `I.` or `II.` alone on a line before its section name is dropped | | Penjelasan layout | `Kind.PENJELASAN_PART` | **new** `test_penjelasan::test_penjelasan_sections_with_the_numeral_on_its_own_line` |
| L20 | Penjelasan labels `Ayat (1)`, `Huruf a`, `Angka 2`; an inserted `Ayat (2a)`; `Huruf 1`, printed for `Huruf l` | | all; Perppu 2/2022 (v21) | `Kind.PENJELASAN_LABEL` | **new** `test_penjelasan::test_penjelasan_labels_for_ayat_huruf_and_angka`; `test_line_classes::test_a_line_is_of_its_class_with_its_fields` |
| L21 | Closing lines: `Agar setiap orang …` (not followed by a capitalised subject: a pasal on promulgation), `Disahkan di`, `Diundangkan di`, `Ditetapkan di`, `Djakarta, tanggal`, LN and TLN lines | | UU 4/2009, 25/1956, 1/1945 (v3, v5); UU 12/2011 Pasal 81 (v29) | `Kind.CLOSING` | `test_closing::test_closing_kept_line_by_line`, `test_old_closing_formula`, `test_a_pasal_on_promulgation_is_not_the_closing`; `test_structure::test_old_spelling_closing_and_penjelasan` |
| L22 | Old and misread closing forms: `Dikeluarkan di`, `Disahkah di`, `Disjahkan di`, `Diumumkan` | | old spelling, OCR | `Kind.CLOSING` | **new** `test_closing::test_closing_variants_end_the_last_pasal` |
| L23 | `LAMPIRAN`, `LAMPIRAN I` … | | UU 14/2013 (v7) | `Kind.LAMPIRAN` | `test_penjelasan::test_lampiran_after_the_penjelasan` |
| L24 | `Salinan sesuai dengan aslinya` starts the copy certification | | UU 14/2013, 2/2025 (v7) | `Kind.SALINAN` | `test_penjelasan::test_lampiran_after_the_penjelasan`, `test_penjelasan_after_the_copy_certification_is_kept` |
| L25 | `Mengetahui:` (or `Mengetahui` alone) starts the State Secretary's attestation | | UU 30/1964, Perppu 8/1963 (v21) | `Kind.ATTESTATION` | `test_line_classes::test_a_line_is_of_its_class_with_its_fields` |
| L26 | `Fatsal` + a number, in figures or words (`pertama`, `ke-tiga`), and a full stop, its explanation run in after it on the line (`Fatsal 2 dimaksudkan` is a reference) | | UU 1/1945 (v21) | `Kind.FATSAL` | `test_headings::test_fatsal_run_into_its_text_is_a_pasal` |
| L27 | A note about the copy, by role: opens (`Kutipan:`, `Sumber: LN`, a picture Lampiran's menu text `Di dalam dokumen ini terdapat lampiran` or `LAMPIRAN GAMBAR LIHAT FISIK`), head (`CATATAN`, the rule of dashes above it) or follows (`RALAT`, `Disetujui D.P.R.`); the wordings are rows of `pdf/vocabulary.py` | | 2026-12-14: UU 5/1968, UU 14/1969 (v23), UU 15/1958 (v27) | `Kind.NOTE`; `NOTE_OPENS`, `NOTE_HEADS`, `NOTE_FOLLOWS` | `test_notes::test_copy_notes_leave_the_law_text` |
| L28 | A Lampiran table read from the PDF (`pdf/tables.py`) and put back into its stored page as one line: `␞TABLE ` and the table as JSON (S44) | | 2026-12-14: UU 23/2014 (v28) | `Kind.TABLE`; `tables.MARK` | `test_tables::test_the_tables_of_consecutive_pages_are_one_table` |
| L29 | A pasal named by words, the whole line: `Pasal tunggal.`, `Pasal satu-satunya`, `Satu-satunya pasal.`, `Pasal penutup`, `Pasal terakhir.`; its field is the heading as printed | | 2026-12-24: UU 9/1949, PP 8/1946 (v37) | `Kind.NAMED_PASAL` | `test_headings::test_a_pasal_named_by_words_is_a_pasal_without_a_number` |
| L30 | A diktum word (`Pertama`, `Kesatu`, `Kedua` … `Kesepuluh`, or in capitals) and a colon or full stop, or a Roman numeral and a full stop (`II.`), with the text printed after it | | 2026-12-24: PP 13/1958, Perpres 14/1965 (v37); Roman: PP 28/1949, PP 38/1954, Perpres 27/1963 (v39) | `Kind.DIKTUM` | `test_headings::test_a_body_of_diktum_units_is_read_as_its_units` |
| L32 | An ayat with a letter after its number, `(1a)`: put in by an amendment, the numbers of the others stay | | 2026-12-28: UU 19/2016, UU 2/2025 (v46) | `Kind.INSERTED_AYAT` | `test_inserted::test_an_inserted_ayat_is_one_of_its_own` |
| L33 | An item with a letter after its number or a digit after its letter, `13a.`, `f1.`, put in the same way | | 2026-12-28: UU 3/2020 Pasal 1, Perpres 70/2012 (v46) | `Kind.INSERTED_ITEM` | `test_inserted::test_an_inserted_item_is_one_of_its_own` |
| L34 | In a Penjelasan, a pasal with its explanation on the same line: `Pasal 8 : Cukup jelas.`, `Pasal 9 Cukup Jelas.`, `Pasal 12 ayat (2) : …`, `Pasal 3 huruf a : …`, `Pasal 30 : Ayat (1) : …`. Without a colon or `Cukup jelas` it is a reference (`Pasal 5 ayat (1)`), and `Pasal 19 s/d 20 : …` names several pasal | | 2026-12-28: Perda Kota Surabaya 9/2010, Perda Kab. Kolaka Timur 5/2022 (v47) | `Kind.PASAL_RUN_IN` | `test_penjelasan::test_an_explanation_on_the_line_of_its_pasal_is_read_under_it`, `test_line_classes::test_a_line_is_of_its_class_with_its_fields` |
| L35 | A heading too misread for L2 to L5 and L31, restored where the clean headings before and after it leave out just its number, at most three in a row, and so is a `Pasal` whose number is not printed or illegible (`Pasal ⟦?⟧`) when just one is missing: `Pasa 42` between `Pasal 41` and `Pasal 43`, `Pasal 12 8`, `1 Pasal 39`, `Pasa19` for 9. A heading that reads as it stands (`Pasal 4`, `Pasal I`), an inserted one (`Pasal 16 B`) and a reference (`dalam Pasal 53`) stay | | 2026-12-28: UU 8/2016, Perda Kab. Kutai Kertanegara 4/2019 (v48) | `RESTORE_PASAL`; `_restore_misread` | `test_headings::test_a_misread_heading_is_restored_between_the_headings_around_it`, `test_a_line_that_is_no_misread_heading_stays_as_printed`, `test_the_heading_without_its_number_is_the_one_missing` |
| L36 | A place and a date alone on the line: `Semarang, 24 Maret 1990` | | 2026-12-28: Perda Prov. Jawa Tengah 7/1990 (v49) | `Kind.PLACE_AND_DATE` | `test_closing::test_a_place_and_date_after_the_last_pasal_is_the_signing` |
| L37 | A Pembukaan head whose M the font sets a gap after: `M enimbang`, `M EM UTUSKAN` | | 2026-12-28: Perda Kab. Tegal 16/2006 (v50) | `REPAIRS` L37 | `test_headings::test_a_gap_after_the_m_does_not_hide_a_pembukaan_head` |

## Structure

What a line means given what came before: the state machine in `pdf/structure.py` (rewrite
step 2, done). `State` is the part being read (front, preamble, body, an amending law's Pasal I,
closing, certification, the Penjelasan's Umum, Pasal demi Pasal and an amending law's Pasal I,
Lampiran). `Context` holds the counters, the open lists, the document so far and `part`, the
part that CLOSING and SALINAN lie over and give way to (`settle`). `TABLE` gives each state its
cells in the order they are tried: a cell is a line class, a guard (counters, and a read-only
`View` of the lines around for the look-ahead rules and of where each joined file starts), an
action and the next state.

Code names the cells (`Cell.name`) that carry out the rule, then the guards and helpers they
use; a cell may sit in several states. `test_structure_table::test_a_state_reads_its_lines`
reads each rule's lines from its state, and
`test_structure_table::test_every_rule_sits_in_the_cells_the_inventory_names` checks the Code
column against the cells' ids.

| ID | Rule | Ref | Cause | Code | Test |
|---|---|---|---|---|---|
| S1 | A Pasal heading is taken only as the next number; anything else is a reference that starts a wrapped line | yes | v1 | `pasal_first`, `pasal`, `pasal_of_amending_law`; `pasal_follows` | `test_structure::test_cross_reference_is_not_a_heading`, `test_structure` |
| S2 | `Pasal 2A` after `Pasal 2` | | Lampiran II item 234 | `pasal_first`, `pasal`; `pasal_follows` | **new** `test_headings::test_inserted_pasal_with_a_letter_follows_its_number` |
| S3 | A number off the sequence is a misprint when it follows a sentence end and the next heading (within 400 lines) confirms it; warned. Before the body, a first `Pasal II` with the next heading `Pasal II` too is an amending law's Pasal I, kept as printed | yes | UU 19/1948, 29/1948, 1/1951 (v13); PP 6/1997 (v39) | `pasal`, `pasal_i_misprinted`; `misprinted`, `next_heading`, `next_pasal_printed`, `after_sentence`, `NEXT_HEADING_WITHIN` | `test_headings::test_misprinted_heading_numbers_confirmed_by_the_next_heading`, `test_an_amending_laws_pasal_i_printed_as_pasal_ii_is_its_first_pasal` |
| S4 | A heading after `… berikut:` is a quoted pasal, never a misprint or skip | yes | UU 7/2021 (v17) | `pasal`; `quote_follows` | `test_amending_laws::test_quoted_pasal_of_an_amended_law_is_not_taken_as_a_skipped_number` |
| S5 | BAB in sequence; the same number again only when a capitals title follows (kept as printed) | | UU 19/1997 | `bab_before_pasal`, `bab`; `title_follows` | `test_headings::test_bab_printed_twice_is_kept_as_printed` |
| S6 | BAB title: the capitals lines up to the next heading; old laws: up to 4 short lines in normal capitals before a heading | | UU 25/1956 (v5) | `bab_before_pasal`, `bab`; `take_title` | `test_headings::test_headings_with_a_full_stop_and_old_numbering` |
| S7 | Bagian and Paragraf only inside a BAB; their title is the next line | | Lampiran II item 70 | `bagian`, `paragraf`; `take_title` | **new** `test_headings::test_bagian_and_paragraf_have_one_title_line_and_need_a_bab` |
| S8 | Ayat only as the next number; a new ayat closes the lists | | v1 | `ayat` | `test_structure::test_cross_reference_is_not_a_heading` |
| S9 | Numbers inside a lettered item (and letters inside a numbered one) nest one deeper; lists reset per pasal | | b14f553f | `list_item`; `place` | `test_structure::test_numbers_inside_letters_and_back`, `test_list_nesting_resets_per_pasal` |
| S10 | A list starts only at `a.` or `1.`; a lone `c.` is a reference wrapped onto the line | yes | v1 | `list_item`; `place` | **new** `test_structure::test_a_list_starts_only_at_a_or_1` |
| S11 | Lines joined with a space; `Undang-` + `Undang` without | | v1 | `title_continues`, `preamble_text`, `text`; `append`, `join` | `test_structure::test_hyphen_join_and_nesting` |
| S12 | Spacing tidied: `Undang- Undang`, space before `,;:.)`, after `(`, inside quotes | | justified layout | `tidy` (in `parse_files`, after the table) | **new** `test_structure::test_spacing_of_joined_lines_is_tidied` |
| S13 | Before the first label every line is title, joined | | v1 | `opening`, `crest_caption`, `title`, `title_continues` | `test_headings::test_crest_caption_is_not_the_title` |
| S14 | Preamble lists: the first item on the label's line or after a lone `:`; flat | | UU 14/2013, 6/1964 (v5) | `preamble_label`, `label_alone`, `preamble_item` | `test_headings::test_preamble_lists_on_the_label_line_and_after_a_colon` |
| S15 | `Dengan persetujuan …` is its own preamble part, not glued to the last Mengingat item | | v5 | `preamble_label` | `test_headings::test_preamble_lists_on_the_label_line_and_after_a_colon` |
| S16 | After the last pasal a closing line opens the closing; every later line is a closing line as printed; the `Agar …` sentence joins until its full stop | | UU 4/2009, 25/1956 (v5) | `closing_opens`, `closing_sentence`, `closing_line`, `closing_in_salinan`; `settle` | `test_closing::test_closing_kept_line_by_line`, `test_old_closing_formula` |
| S17 | A `RANCANGAN` line after the closing is not a closing line | | RUU drafts | `closing_gives_way` | **new** `test_structure_table::test_the_closing_lies_over_its_part_and_gives_way_to_it` (pins G4) |
| S18 | The Penjelasan starts only after a pasal, once | | v1 | `penjelasan_opens`; `penjelasan_to_come` | partly: `test_penjelasan::test_penjelasan_quoted_in_a_lampiran_after_the_penjelasan_stays_in_the_lampiran` |
| S19 | In the Penjelasan a pasal heading in sequence, or any later pasal of the law after a sentence end | | UU 2/1962 (v13) | `p_pasal`; `p_pasal_follows` | `test_penjelasan::test_penjelasan_may_skip_pasal` |
| S20 | A misprinted pasal in the Penjelasan, confirmed by the next heading | | v13 | `p_pasal`; `misprinted` | **new** `test_penjelasan::test_misprinted_pasal_in_the_penjelasan_is_kept_when_the_next_one_confirms_it` |
| S21 | An amending law's Penjelasan has `Pasal I`, `Pasal II`; Arabic pasal inside are labels | | UU 2/2025, 11-13/2022 (v8, v12) | `p_pasal_i`; `Context.amending_law` | `test_penjelasan::test_penjelasan_after_the_copy_certification_is_kept`; `test_amending_laws::test_amending_penjelasan_puts_angka_above_ayat` |
| S22 | Penjelasan: a new paragraph where a line starts with a capital, or a number and a capital (`8. Seperti`), after a sentence end, in the Umum and under a pasal or label. The PDF gives lines, not paragraphs; this is the break the lines show | | v1; UU 24/1956, UU 27/1953 (v21) | `paragraph`, `text_after_heading`; `paragraph_starts`, `NUMBERED_PARAGRAPH_RE` | **new** `test_penjelasan::test_penjelasan_sections_with_the_numeral_on_its_own_line`; `test_structure_table::test_a_state_reads_its_lines` |
| S23 | A Lampiran keeps its lines as printed, a Penjelasan heading too, unless it names the law itself (number and year of the title) and the law's Penjelasan has not come: then it opens the Penjelasan, read from a separate PDF after the Lampiran. A Perppu enacted by the law is printed whole in the Lampiran, its Penjelasan too | | UU 14/2013, 13/2022 (v7, v12), UU 9/2017 (v18) | `lampiran_opens`, `penjelasan_in_lampiran`, `lampiran_in_lampiran`, `lampiran_text`; `penjelasan_of_the_law`, `CITED_RE`, `PENJELASAN_TITLE_LINES` | `test_penjelasan::test_lampiran_after_the_penjelasan`, `test_penjelasan_quoted_in_a_lampiran_after_the_penjelasan_stays_in_the_lampiran`, `test_penjelasan_of_an_enacted_perppu_stays_in_the_lampiran_and_the_laws_own_follows`; `test_structure_table::test_a_state_reads_its_lines` |
| S24 | The copy certification (`Salinan sesuai dengan aslinya` …) after the first pasal is left out with a warning; inside a Lampiran without one | | UU 14/2013 | `salinan_opens`, `salinan_in_lampiran`, `salinan_line` | `test_penjelasan::test_lampiran_after_the_penjelasan` |
| S25 | The certification skip ends at a Penjelasan or Lampiran heading, or after `SALINAN_MAX` lines with a warning; the lines it skips are `Document.left_out`, which word coverage does not count (`checks.read_words`) | | UU 2/2025 (v8); 2026-12-23: PP 104/2012 seemed to lose 3% of its words to them | `salinan_runs_out`, `salinan_ends`; `SALINAN_MAX` | `test_penjelasan::test_penjelasan_after_the_copy_certification_is_kept`, `test_a_runaway_copy_certification_skip_is_capped`, `test_checks::test_the_copys_certification_the_parser_leaves_out_is_not_a_lost_word` |
| S26 | A first `Pasal I` before any BAB makes the law amending | | UU 18/2025, 14/2013 (v7) | `pasal_1_read_as_i`, `pasal_i`, `pasal_of_amending_law` | `test_amending_laws::test_amending_law_keeps_quoted_pasal_inside_pasal_i` |
| S27 | In an amending law, BAB, Bagian, Paragraf and Arabic Pasal lines standing after a finished sentence are the amended law's quoted wording: they open a quote (S42) | yes | UU 18/2025, 14/2013 (v7) | `quoted_pasal_1`, `quoted_heading` | `test_amending_laws::test_amending_law_keeps_quoted_pasal_inside_pasal_i` |
| S28 | `Pasal I.` followed by `Pasal 2` with no amendment wording was a misprint of Pasal 1 | | UU 16/1953 | `own_pasal_2`; `amends_so_far` | `test_headings::test_misprinted_pasal_i_in_an_ordinary_law` |
| S29 | The law's own `Pasal 2` after amendments in Pasal I: after a finished sentence, no quoted Pasal 1 | | UU 2/1953, 12/1957 | `own_pasal_2`, `quoted_pasal_1`, `quote_ends_at_own_pasal_2` | `test_amending_laws::test_own_pasal_2_after_amendments_in_pasal_i` |
| S30 | OCR's `Pasal 1` read as `Pasal I` when the title says PERUBAHAN and `Beberapa ketentuan … diubah` follows; warned | | UU 18/2025 (v7) | `pasal_1_read_as_i`, `pasal_1_read_as_i_in_bab`; `reads_as_amending` | `test_amending_laws::test_ocr_reads_pasal_i_as_pasal_1` |
| S31 | A document is amending when its first pasal has a Roman number | | v7 | `Document.amending` (outside the table) | `test_amending_laws::test_amending_law_is_recognised_from_its_first_pasal` |
| S32 | Before the Penjelasan's first pasal a part line (`I. UMUM`, `II. PASAL DEMI PASAL`) opens its part; the numeral alone on its line is dropped | | UU 6/1967, 2/2025 (v8) | `part_numeral`, `part` | `test_penjelasan::test_penjelasan_sections_with_the_numeral_on_its_own_line`, `test_penjelasan_with_lettered_sections` |
| S33 | `Ayat (1)`, `Huruf a`, `Angka 2` are labels only under a Penjelasan pasal | | Lampiran II item 190 | `p_label` | `test_penjelasan::test_penjelasan_labels_for_ayat_huruf_and_angka` |
| S34 | A joined file (decision 0023) with no Penjelasan or Lampiran heading in its first lines starts a Lampiran once the law's own text has ended (its closing read, or its Penjelasan open); in the body or a Lampiran it goes on with what is open (a body or a Lampiran in parts). A copy certification ends with its file | | 2026-11-28: UU 13/2014 and 17 other ratification laws had the treaty, a file of its own, as Penjelasan or closing text (v20) | `file_opens_lampiran`, `salinan_ends_at_file`; `file_opens_no_part`, `file_starts`, `FILE_HEAD_LINES` | `test_joined_files.py` |
| S35 | `(2)` printed without `Ayat` under a Penjelasan pasal is an ayat label, in sequence from `(1)` and after a finished entry (a full stop, `Cukup jelas`, the pasal heading); `(1)` may start again (an amending law's next change) | | 2026-11-28: UU 1/1974 `(1) … (2) …` in one entry, `Cukup jelas. (2)Cukup jelas` | `p_ayat`; `p_ayat_follows`, `entry_ended` | `test_structure_table::test_a_state_reads_its_lines`, `test_penjelasan::test_lists_and_ayat_printed_alone_in_the_penjelasan_are_valid_akoma_ntoso` |
| S36 | Penjelasan lists, strictly: a list starts only at `a.` or `1.` right after a colon or as the first line under a pasal or label (2026-12-23: UU 1/1962, v35), and goes on only with the next letter or number of an open list (numbers in a lettered item nest, as S9); written as a Bluebell `BLOCKLIST`, so prose and lists mix in any order. The same rule is meant for prose Lampiran | | 2026-11-28: 491 texts with `a. … b. …` inside one paragraph (UU 13/1997) | `p_item`; `p_item_follows`, `place` | `test_structure_table::test_a_state_reads_its_lines`, `test_penjelasan::test_lists_and_ayat_printed_alone_in_the_penjelasan_are_valid_akoma_ntoso` |
| S37 | `Angka 1` in an amending law's Pasal demi Pasal, before any pasal, opens `Pasal I` (not printed; warned), so its labels nest as under a printed one | | 2026-11-28: UU 13/1997 | `implicit_pasal_i`; `open_p_pasal` | `test_structure_table::test_a_state_reads_its_lines` |
| S38 | `Mengetahui:` in the Penjelasan opens the closing: the attestation lines stay as printed, out of the last entry | | 2026-11-28: UU 30/1964 and 19 other laws of the 1960s (`Cukup jelas. Mengetahui: Sekretaris Negara, …`) | `attestation_opens` | `test_structure_table::test_a_state_reads_its_lines` |
| S39 | After the Penjelasan heading, its title is the lines in capitals (`No.`, `tentang` aside); the first other line starts a paragraph | | 2026-11-28: UU 13/1952, UU 1/1945 (gap G8): a Penjelasan without part headings was read whole into its heading | `text_after_heading`; `after_heading`, `title_line`, `TITLE_SMALL_RE` | `test_structure_table::test_a_state_reads_its_lines`, `test_penjelasan::test_an_old_penjelasan_keeps_its_title_apart_from_its_paragraphs` |
| S40 | `Fatsal pertama. …` in sequence is the Penjelasan's pasal (written `ART pertama`, the number as printed), its run-in explanation the first paragraph | | 2026-11-28: UU 1/1945 | `fatsal`; `fatsal_follows`, `pasal_number` | `test_headings::test_fatsal_run_into_its_text_is_a_pasal` |
| S41 | After the first pasal, outside a Lampiran, a note about the copy opens the Catatan: on an opening line, or on a head next to another note line (the rule above `CATATAN`, `CATATAN` under the rule or above a note line, a Lampiran heading or the end). The rule is left out; every later line is a note, a note line starting a new one, until a Penjelasan or Lampiran heading or a joined file. Written as `ATTACHMENT Catatan`, out of the law text (plan section 4) | | 2026-12-14: UU 5/1968, UU 1/1950 (an erratum quoting Pasal 126), UU 27/1954 (`CATATAN:` above a list stays Penjelasan text) | `note_rule`, `note_opens`, `note_ends_at_file`, `note_ends`, `rule_in_note`, `note_in_note`, `note_line`; `note_starts`, `rule_starts` | `test_notes::test_copy_notes_leave_the_law_text`, `test_catatan_above_a_numbered_list_stays_penjelasan_text`, `test_a_note_gives_way_to_a_lampiran_heading` |
| S42 | In an amending law's pasal, the new wording a change quotes is read as its own structure (BAB, Bagian, Paragraf, Pasal, ayat, items), marked quoted and written as a QUOTE under the change. A quote opens at a quoted heading (S27) or after a change ending `… berbunyi sebagai berikut:`; it ends at the next numbered change (the next number, an amendment verb in its sentence, over at most `POINT_LINES` lines), the law's own next Roman pasal, its own `Pasal 2` (S29), or a Penjelasan, closing or Lampiran heading. A quoted pasal is not one of the law's own (`pasal_count`, `measure`, anchors) | | 2026-12-14: UU 16/2019 (quoted ayat read as Pasal I's own), UU 13/1953 (a UU Darurat quoted whole), UU 13/2022; 2026-12-19: UU 13/2022's point 18 says `diubah` on its 7th line, and points 18 and 19 were read into the quoted Pasal 99 (v33) | `amendment_point`, `quoted_heading`, `quote_opens`, `quote_ends_at_part`, `quote_ends_at_own_pasal_2`, `quote_ends_at_own_pasal`, `quote_ends_at_point`, `quoted_bab`, `quoted_bagian`, `quoted_paragraf`, `quoted_pasal`, `quoted_ayat`; `next_amendment_point`, `quote_due`, `AMENDMENT_VERB_RE`, `QUOTE_DUE_RE`, `POINT_LINES` | `test_amending_laws::test_amending_law_keeps_quoted_pasal_inside_pasal_i`, `test_quoted_wording_is_written_as_a_quote_under_its_change`; `test_structure_table::test_a_state_reads_its_lines`, `test_a_change_whose_verb_comes_late_in_its_sentence_is_the_next_change` |
| S43 | After the closing, a line opening with `LAMPIRAN` opens a Lampiran in a form L23 does not read (`LAMPIRAN 1`, `LAMPIRAN A`, `LAMPIRAN. 1`, `LAMPIRAN UNDANG-UNDANG 1950 No. 12`, `LAMPIRAN PADA PASAL 2 …`). In a Lampiran numbered in Arabic, a heading with the next number opens the next one (`LAMPIRAN 2` in `LAMPIRAN 1`); a treaty's own annexes (`LAMPIRAN 1A`, `LAMPIRAN D` after `LAMPIRAN C`) stay text. The attachment is named `Lampiran` and the number as printed (`Lampiran II`, by `attachment_name` in `akn/bluebell.py`), the heading itself the PART under it | | 2026-12-14: UU 5/2003 and 17 other laws had their Lampiran as closing text, UU 11/2017 (v27) | `lampiran_after_closing`, `next_lampiran`; `loose_lampiran`, `LOOSE_LAMPIRAN_RE`, `LAMPIRAN_NUMBER_RE` | `test_penjelasan::test_numbered_lampiran_after_the_signatures_are_read_one_by_one`, `test_lampiran_is_named_by_its_printed_number` |
| S44 | (Which tables are kept: decisions 0085 and 0107.) In a Lampiran, a table line (L28) and the table lines right after it with as many columns are one table, printed over several pages: each later page's header rows are dropped when they repeat the first's (`_alike`, as OCR misreads a word; a first row a later page repeats is the heading when no row numbers the columns) and are left out of the word coverage check, and a first row whose number and first cell are empty is joined to the row before it, cell by cell, or to the taller cell that reaches there. Written as a Bluebell `TABLE` in the Lampiran's PART: the header rows as `TH`, the rest `TC`, each line of a cell a paragraph. A cell over several rows or columns keeps its span (`tables.Span`). The tables are read (`scripts/lampiran_tables.py`) with PyMuPDF's `find_tables` from the pages with a text layer and cell by cell from the picture of an OCR'd page (`pdf/scan_tables.py`), kept only when they agree with the stored rows they stand for (`agreeing_rows`), stored in `data/sources/tables` with the sha256 of the file they were read from, and put into a stored page only when the stored text is of the same bytes (`textstore.lines_of`) | | 2026-12-14: UU 23/2014's 144 table pages were read as lines of its five columns run together (v28); 2026-12-18: UU 10/2008's heading row on each page (v30) | `lampiran_table`; `take_table`, `join_tables`, `table_of` | `test_tables::test_the_tables_of_consecutive_pages_are_one_table`, `test_a_table_is_written_as_an_akoma_ntoso_table_the_lampiran_page_reads`, `test_a_heading_printed_on_each_page_without_column_numbers_is_the_heading_once` |
| S45 | In a Lampiran, its own heading printed again after no more than `COVER_LINES` title lines (a cover page) is the same Lampiran: the heading is kept as a line of its text | | 2026-12-19: UU 1/2021 printed each of its 17 annexes' heading on a cover page and again over the annex, and listed each twice (v31) | `lampiran_again`; `COVER_LINES` | `test_penjelasan::test_a_lampiran_heading_printed_again_after_its_cover_page_is_the_same_lampiran` |
| S46 | In a Lampiran, a Lampiran heading right after the sentence showing an example (`Contoh:`, `Contoh: LAMPIRAN I`; over at most `EXAMPLE_LINES` lines, then ending with a colon) is the example: a line of the Lampiran's text | | 2026-12-19: UU 12/2011's Lampiran II quoted two sample headings and was read as two more Lampiran (v32) | `quoted_lampiran`; `EXAMPLE_RE`, `EXAMPLE_LINES` | `test_penjelasan::test_lampiran_heading_quoted_as_an_example_does_not_start_a_lampiran`, `test_a_lampiran_heading_after_an_example_over_lines_is_the_example` |
| S47 | In a Lampiran, a closing line (`CLOSING_LINES`) is the law's own only while the law's closing holds no line of its part yet and it leaves no blank to fill in (`TAHUN ... NOMOR ...`); otherwise it is printed again by an attached law or is an example, and is the Lampiran's text | | 2026-12-19: UU 13/2022's Lampiran II examples (`Disahkan di Jakarta` … `LEMBARAN NEGARA REPUBLIK INDONESIA TAHUN ... NOMOR ...`) were read into its closing and its reparse was refused; UU 12/2011: 52 lines of Lampiran II's examples; UU 17/2016: the attached Perppu's closing lines (v33) | `closing_in_lampiran`; `own_closing_line`, `BLANK_RE` | `test_penjelasan::test_closing_formula_quoted_in_a_lampiran_stays_in_the_lampiran` |
| S48 | Before a pasal's first ayat, `(1)` after a lettered item ending in a colon opens a list nested in that item, and `(2)` … go on with it; they are not ayat, and the next letter returns to the outer list | | 2026-12-23: UU 1/1962 Pasal 1 read `a. Penyakit karantina ialah: (1) Pes …` as ayat, and points b to p ran into ayat (6) (v35) | `sub_item`; `place` | `test_structure_table::test_a_state_reads_its_lines` |
| S49 | A pasal named by words (L29) is a pasal without a number, written `ART - <heading as printed>`: `Pasal tunggal` and `Satu-satunya pasal` open the body, `Pasal penutup` and `Pasal terakhir` come after a pasal; a `Pasal tunggal` after a pasal is the one of a law the text quotes and stays text. The count of numbered pasal does not move | | 2026-12-24: UU 9/1949, UU 7/1949, PP 8/1946 and PP 31/1949 gave no pasal (v37) | `only_pasal`, `named_pasal`; `names_the_only_pasal`, `closes_the_pasal` | `test_headings::test_a_pasal_named_by_words_is_a_pasal_without_a_number`, `test_a_closing_pasal_named_by_words_does_not_open_the_body` |
| S50 | Before the body, a first diktum (L30) with no `Pasal 1` or `Pasal I` to come opens a body of diktum units (plan section 2, `PERTAMA.` as a unit): each the next in order of the same series (words, or Roman numerals) is a pasal without a number, its word or numeral as the heading, and a unit of the other series is text; the text after the word starts its first paragraph. A `Pertama: Mencabut …` over a law's Pasal 1 stays a point of the decision formula | | 2026-12-24: PP 13/1958, PP 35/1948, Perpres 14/1965 gave no pasal (v37); PP 28/1949, PP 38/1954 (v39) | `diktum_first`, `diktum`, `diktum_text`, `diktum_alone`; `diktum_opens`, `diktum_follows` | `test_headings::test_a_body_of_diktum_units_is_read_as_its_units`, `test_a_body_of_roman_units_is_read_as_its_units`, `test_a_numbered_decision_over_pasal_1_is_not_a_diktum` |
| S51 | In a Lampiran, a numbered heading (`LAMPIRAN IIA`, `LAMPIRAN I.B`, any form of `LAMPIRAN_NUMBER_RE`) with the law's own `NOMOR n TAHUN y` in the `OWN_NAME_LINES` lines after it opens the law's next Lampiran | | 2026-12-25: Perpres 60/2022 (v41) | `own_lampiran` | `test_joined_files::test_a_joined_file_headed_by_its_number_and_the_law_opens_the_next_lampiran` |
| S52 | In a Lampiran, its own heading printed again, with a number or over a line the Lampiran already holds, is one each page prints: a line of its text | | 2026-12-25: Perpres 129/2018 (v41) | `running_lampiran` | `test_joined_files::test_a_lampiran_heading_printed_on_every_page_opens_one_lampiran` |
| S53 | An amendment of the UUD 1945 (title `PERUBAHAN … UNDANG-UNDANG DASAR`) prints only what it changes: after its lead-in (`… berbunyi sebagai berikut:`) the first Pasal heading opens the body whatever its number, a later number or the same with a letter follows, and an ayat may be any later one. A number past the UUD's last pasal has a letter read as a digit (`Pasal 281` is 28I), kept as printed. `ATURAN PERALIHAN` and `ATURAN TAMBAHAN` are parts without a number, with pasal in Roman numerals, in the UUD 1945 itself too | | 2026-12-28: Perubahan Pertama opens with Pasal 5 and Perubahan Kedua with Pasal 18, and neither gave a text; Ketiga and Keempat gave one run of text (v44); the UUD's own Aturan ran into Pasal 37 (v45) | `uud_changes_open`, `uud_aturan_open`, `uud_bab`, `uud_aturan`, `uud_roman_pasal`, `uud_pasal`, `uud_ayat`, `uud_ending` | `test_structure_table::test_an_amendment_of_the_uud_opens_with_the_pasal_it_changes` |
| S54 | In the UUD 1945 (title `UNDANG-UNDANG DASAR …`) the line `PEMBUKAAN` opens the preamble; its paragraphs have no labels, so each starts after a heading or the end of a sentence | | 2026-12-28: the whole Pembukaan stood in the title, which no page shows (v45) | `uud_pembukaan_opens`, `uud_alinea` | `test_structure_table::test_the_uud_opens_with_its_pembukaan` |
| S55 | `(1a)` after `(1)`, `(1b)` after `(1a)`, at the start of a sentence, is an ayat of its own; `(2)` follows it as it would follow `(1)` | | 2026-12-28: about 780 inserted ayat stood in the text of the ayat before them (v46) | `inserted_ayat`; `next_inserted` | `test_inserted::test_an_inserted_ayat_is_one_of_its_own` |
| S56 | The rows of a Lampiran page that are one paragraph, as `data/sources/paragraphs` names them, are one line of its text, and a margin note is a line of its own over the paragraph it stands beside (decision 0106); done before the lines are cleaned, so no cell reads them | | 2027-01-02: UU 18/2023 and UU 3/2021 were shown a printed line at a time | `paragraphs.with_paragraphs` (in `textstore.lines_of`), `scripts/lampiran_paragraphs.py` | `test_paragraphs.py`, `test_textstore::test_the_parser_gets_a_stored_lampirans_paragraphs` |
| S56 | `13a.` after item `13.` of an open list, `f1.` after `f.`, is an item at that level; the list goes on from the item before it | | 2026-12-28: UU 3/2020 Pasal 1 angka 6a, 13a, 14a … (v46) | `inserted_item`; `next_inserted` | `test_inserted::test_an_inserted_item_is_one_of_its_own` |
| S57 | After a lost heading the law goes on at the next one: a later pasal whose own next heading is one more, after a sentence end or a title, or with the next two headings in order (PP 102/1961 prints a title over each pasal), opens, with a warning (`no heading read between Pasal 47 and Pasal 49`). Not when the missing number stands further on (pages scanned out of order), when the line after goes on in small letters, or in a pasal that amends another law. The check `pasal_gap` shows what is missing | | 2026-12-28: Perda Kab. Sintang 3/2009; PP 93/1999 and Perda Kab. Mamasa 2/2023, whose copies lack pages (v48) | `pasal_after_a_lost_one`; `goes_on`, `after_title`, `pasal_to_come` | `test_headings::test_the_pasal_after_a_lost_heading_are_read`, `test_a_later_pasal_that_does_not_follow_a_lost_heading_is_text` |
| S58 | `Pasal 2` before `Pasal 3` in the Pembukaan opens the body when no Pasal 1 (nor Pasal II) comes: the copy lost the heading of Pasal 1, whose text stays in the Pembukaan | | 2026-12-28: Perda Kota Depok 5/2015 gave no pasal (v49) | `pasal_2_first`; `pasal_2_opens_the_body` | `test_headings::test_a_law_whose_pasal_1_lost_its_heading_opens_at_pasal_2` |
| S59 | A place and date alone (L36) after a sentence end, with no pasal to come, open the closing: the signing of regional regulations until the 1990s | | 2026-12-28: Perda Prov. Jawa Tengah 7/1990 (v49) | `place_and_date`; `signs_the_law` | `test_closing::test_a_place_and_date_after_the_last_pasal_is_the_signing` |
| S60 | `Pasal 8 : Cukup jelas.` (L34) opens the Penjelasan's pasal when it is the next one, or a later pasal of the law after a sentence end; `Pasal 12 ayat (2) : …` under Pasal 12 goes on in it. The ayat and huruf named on the line are its labels, an ayat printed again before each of its huruf once | | 2026-12-28: Perda Kota Surabaya 9/2010 had no pasal in its Penjelasan (v47) | `run_in_pasal`, `run_in_pasal_again` | `test_penjelasan::test_an_explanation_on_the_line_of_its_pasal_is_read_under_it` |

## How to add or change a rule

Run these from `pipeline/`.

1. Find the rule. Look up its id in the inventory above. For a new rule, add a row with the next
   free id and the law that caused it (date and example: "2026-11-27: UU 9/2017 ...").
2. Reproduce it with `uv run hukum-rapih explain <law-id | PDF | stored text> --from N --to M`.
   It prints, for each line, the state before, the cell that read it (with its rule ids), the
   kinds the line registry gave it and the state after. `--state` and `--cell` narrow it down.
   It reads a cached PDF without OCR or a stored text, and says when a scanned page was skipped.
3. Make the change in the layer that owns it.
   - A line class (what one line is on its own): add or change a `Rule` in `pdf/lines.py`, with
     its inventory ids, cause and a test in `tests/test_line_classes.py` or the topic's file.
   - Another wording of a Pembukaan head, an opening line, a closing line or a note about the copy (L13, L14, L21, L27): add a
     row to `pdf/vocabulary.py`, with where it was found and a test.
   - Structure (what a line means after what came before): add or change a `Cell` (guard,
     action, next state) in the row of `TABLE` it belongs to, in `pdf/structure.py`. Never an
     `if` in the driver or in an action (the ratchet test fails it). Add a table test with lines
     printed in the law to `tests/test_structure_table.py`.
4. List the id in the Code or Cell column of the inventory; the cell's `ids` carry the same id
   (`test_every_rule_sits_in_the_cells_the_inventory_names` checks it).
5. Run `uv run python scripts/parser_identity.py`. Classify every document that differs as an
   intended fix or a regression. A change meant to keep the output must show zero differences.
6. If the output changes, bump `PARSER_VERSION` and add a line to its comment with a dated
   example. Decide whether `PARSER_REDO_BELOW` (or `OCR_REDO_BELOW`) moves, by the rule in
   `pipeline/AGENTS.md`.
7. Check a stored text against a fresh parse with `uv run python scripts/compare_reparse.py <id>`,
   and keep `scripts/regress.py` and `uv run pytest` green.

`explain` uses the real driver: `parse_lines(lines, observe)` calls `observe` with a `Trace` for
every cell reading (`step` in `pdf/structure.py`). The observer cannot change the output, and
`tests/test_explain.py` checks it.

## Closing fields

`closing.py` reads the stored closing lines (Bluebell `CONCLUSIONS`) into fields.

| ID | Rule | Cause | Code | Test |
|---|---|---|---|---|
| C1 | `Agar (supaya) setiap orang …` is the order to promulgate | UU 4/2009 | `ORDER_RE` | `test_closing::test_modern_closing` |
| C2 | `Disahkan`, `Disahkah`, `Disjahkan`, `Ditetapkan`, `Dikeluarkan` [di place] [pada]: the signing | UU 11/2008, 14/2008 | `SIGNED_RE` | `test_closing::test_modern_closing`, `test_line_breaks_and_blank_place` |
| C3 | `Diundangkan`, `Diumumkan` [di place] [pada tanggal date]: the promulgation | UU 30/1947, 25/1956 | `PROMULGATED_RE` | `test_closing::test_1947_closing`, `test_1956_closing_with_cosigner` |
| C4 | `Djakarta, tanggal …` alone is the signing's place and date | UU 1/1945 | `OLD_PLACE_DATE_RE` | **new** `test_closing::test_old_place_and_date_line_is_the_signing` |
| C5 | `(pada) tanggal …` is the date of the open block; a later one, the gazette's or an approval's, does not replace a date already read (2026-12-28: UU 14/1957) | all | `DATE_RE` | `test_closing::test_modern_closing` |
| C6 | LN line with the year before or after the number | UU 4/2009, 25/1956 | `LN_RE` | `test_closing::test_modern_closing`, `test_1956_closing_with_cosigner` |
| C7 | `ttd.` ends an office printed without a comma | UU 19/1997 | `TTD_RE` | `test_closing::test_offices_without_comma_and_a_misprinted_disahkan` |
| C8 | An office over two lines (`… MANUSIA` / `REPUBLIK INDONESIA,`) | UU 4/2009 | `CONTINUES_RE` | `test_closing::test_modern_closing` |
| C9 | An office ends in a comma or starts with an office word; the next line is the name; later pairs are co-signers | UU 25/1956, 30/1947 | `_is_office`, `person` | `test_closing::test_1956_closing_with_cosigner`, `test_1947_closing` |
| C10 | A second `Disahkan` block is the promulgation, misprinted, with a note | UU 31/1999 | `parse` | `test_closing::test_offices_without_comma_and_a_misprinted_disahkan` |
| C11 | Fields not printed are left out | all | `parse` | `test_closing::test_nothing_invented_from_nothing`, `test_1947_closing` |
| C12 | The closing lines are read back from a stored text's `CONCLUSIONS` | v7 | `conclusions` | **new** `test_closing::test_closing_lines_are_read_back_from_a_stored_text` |
| C13 | A mark after `Ditetapkan di` or `tanggal` (`Ditetapkan di : Bungku`, `pada tanggal, 30 Desember 2020`): the date is taken only when it reads as a day, a month and a year (`10 - 7 - 2014` too); a blank or misread one is left out, and is not the signer's name | 2026-12-28: Perda Kab. Wajo 11/2020, Perda Kab. Buol 5/2017 | `MARKED_DATE_RE`, `READABLE_DATE_RE` | `test_closing::test_a_marked_date_is_taken_only_when_it_reads_as_one` |
| C14 | A date line with a stamp or a misread word before `tanggal` right under the place gives the date; a letter's date (`Surat Keputusan tanggal …`) does not | 2026-12-28: Perda Kab. Lampung Timur 11/2011 | `STAMPED_DATE_RE` | `test_closing::test_the_dates_of_regional_regulations`, `test_the_date_of_the_approval_letter_is_not_the_signing` |
| C15 | A place and date alone, before any other block, is the signing: `Semarang, 24 Maret 1990` | 2026-12-28: Perda Prov. Jawa Tengah 7/1990 | `PLACE_DATE_RE` | `test_closing::test_the_dates_of_regional_regulations` |

## Citations

Six parser rules exist only to keep citations from being read as structure (Ref = yes above):
L3, S1, S3, S4, S10, S27. The parser never reads a citation; it only avoids them.

Citations are read today outside the parser, in `relations.py` and `amendments.py`, on titles
and on an amending law's Pasal I, and in `revocations.py` in running text. A link layer must
reuse these, not add another set:

| ID | Rule | Code | Test |
|---|---|---|---|
| R1 | A law cited in capitals: `UNDANG-UNDANG [DARURAT] [REPUBLIK INDONESIA] NOMOR/NO. n [DRT] TAHUN y`, `PERATURAN PEMERINTAH PENGGANTI UNDANG-UNDANG …`; to an id (`uu_4_2009`, `uu-drt_…`, `perppu_…`) | `relations.CITE`, `cite_id` | `test_relations::test_amendment_titles`, `test_enact_and_revoke` |
| R2 | Amends: `PERUBAHAN [KEDUA …] ATAS`, `MENGUBAH`, `MERUBAH` + R1 | `relations.AMEND_RE` | `test_relations::test_amendment_titles`, `test_not_an_amendment` |
| R3 | Revokes: `PENCABUTAN`, `MENCABUT` + R1 | `relations.REVOKE_RE` | `test_relations::test_enact_and_revoke` |
| R4 | Enacts: `PENETAPAN` + R1 + `MENJADI UNDANG-UNDANG` | `relations.ENACT_RE` | `test_relations::test_enact_and_revoke` |
| R5 | Changed, inserted, deleted pasal from `Ketentuan … diubah`, `Di antara … disisipkan … yakni …`, `Pasal n dihapus` | `relations.CHANGED_RE`, `BETWEEN_RE`, `INSERTED_RE`, `DELETED_RE`, `PASAL_RE` | `test_relations::test_changes_in_text` |
| R6 | OCR digits in cited pasal numbers (`4O`, `l3`, `Pasil`), `168` after `16A` read as `16B`; the text is never changed | `relations._num`, `_sequence` | `test_relations::test_ocr_misreads_in_numbers_only` |
| R7 | Pasal I split into numbered instructions and the new wording of each pasal | `amendments.py` (`HEAD`, `VERB`, `FOLLOWS`, `PASAL_RE`) | `test_amendments.py` |
| R8 | A law cited in running text, any case, numbers read through OCR misreads (`Nomor 1 1 Tahun 2O2O`), with `Drt`, `Pnps` and `Prp` forms; the revocations a law states, their part and their checks (decision 0031) | `revocations.CITE`, `target_id`, `in_text`, `relations` | `test_revocations.py` |

R7 in detail (2026-11-28; measured by `pipeline/scripts/amendment_report.py`, run on Actions by
`amendments.yml`). Each rule has a test named after it: in `test_amendments.py`, the merge of
some ayat in `test_corpus_collections.py`, the two `history.py` rules in `test_history.py`.

- A `Pasal n dihapus` inside a header (`Ketentuan huruf d Pasal 66 dihapus sehingga Pasal 66
  berbunyi …`, UU 3/2020) neither starts an instruction nor deletes the pasal: an ayat, huruf,
  angka or butir is deleted and the pasal gets new wording (`SUBUNIT_BEFORE`, `numbered_list`).
  A change of a huruf, angka or butir printed without its pasal is not read (Perppu 3/2000).
- `sehingga Pasal n berbunyi` names the reworded pasal when the header names only ayat
  (UU 10/2016). Positions (`Di antara Pasal 15 dan Bab VI`, `Diantara pasal 5 dan pasal 6`,
  `Setelah Bab IC`) name no changed pasal (`POSITION`).
- An inserted pasal always carries a letter: a last `0`, `1`, `5`, `8` printed in its number is
  `O`, `I`, `S`, `B` (UU 1/2025 `Pasal 30` after `3N`, UU 35/2014 `Pasal 761`; `_inserted`).
- An inserted pasal misprinted in the header takes the number of its heading, when that fits the
  place the header names (UU 11/2020 `Pasal 152B` between Pasal 153 and 154; `_placed`).
- An ayat number after the word `ayat` starts no ayat (`Pasal 87 ayat (1) dan ayat (2) dihitung`,
  Perppu 2/2022; `_ayat_pattern`). A point may lack its dot after `:` or `;` (`terdiri atas: a
  instansi`), and after `;` a letter may be read as another sign (`_READ_AS`: `g` as `8`, `o` as `0`) or
  as a capital (`_letter_pattern`). After `z` come `aa`, `bb` (UU 32/2009 Pasal 63).
- A place inside one pasal changes that pasal (`Di antara Pasal 1 angka 19 dan Pasal 1 angka 20
  disisipkan 1 (satu) angka`, UU 11/2020; `WITHIN`).
- An omnibus law's instructions stand in its own pasal, one block per law it changes (`omnibus.py`,
  decision 0084).
- One change with no number, in Pasal I or in an old law's Pasal 1 followed by its
  commencement Pasal 2, when the introduction names a pasal (Perppu 4/2009, UU 2/1967). An old
  law's list is not read: its other instructions (`harus dibaca` for a word throughout, a huruf
  replaced) are not pasal wording, so the amendment stays unread rather than read in part
  (UU 21/1948, UU 17/1961, UU 4/1967).
- A number skipped in a numbered list is an instruction not recognised (`Pada Pasal 1 ayat (3)
  huruf b, perkataan … dihapus`, UU 5/1975): it is kept with no pasal, so the merged text is
  not complete, and the instruction before it ends where it starts (`numbered_list`). A number
  printed twice, or a list inside an instruction that starts again at 1, is not a gap. The
  instruction starts these gaps showed (`Pasal 79 diubah`, `di hapus`, `Menambah dua ketentuan
  baru … yang dijadikan`, `disempurnakan`, `Mengubah judul`, `Frasa Bagian …`) are listed with
  their laws at `HEAD`.
- Old wording: `ditambahkan satu pasal 5a`, `diadakan satu pasal lagi, yaitu pasal 1a`,
  `dijadikan Pasal 83A`, `Menyetujui perubahan pasal 2`; a quoted wording loses its quotation
  marks (`INSERTED`, `_unquote`). The colon after `sebagai berikut` may be missing (UU 19/2019).
- Headings and the Penjelasan (`Setelah Bagian Kesatu ditambahkan 1 (satu) bagian`, `Ketentuan
  Pasal 43 tetap, penjelasan … diubah`) are not pasal wording, unless the quoted text holds a
  pasal: then its pasal headings are read (`Ketentuan Bab VII diubah …: BAB VII … Pasal 62 …`,
  UU 2/2022; `HEADING`, `_headings`).
- A change of some ayat: the instruction names them and only those are printed (Perppu 5/2008
  `Pasal 37A ayat (1)`), or the one ayat named is printed without its number (Perppu 36/1960),
  or the heading names it (`Pasal 3 ayat (2) Jumlah …`, UU 4/1978). The merge replaces or adds
  only those ayat (`merged_lines`); a pasal printed whole replaces the whole pasal.
- The MPR's amendments of the UUD 1945: the lead-in names the pasal, by ayat, and the BAB
  headings; every pasal heading after it is a changed pasal, one not named changes the ayat
  printed (`_mpr`). Renumbering and the Aturan Peralihan and Tambahan are not applied.
- In `history.py`: where an instruction changes or adds (`mengubah dan/atau menambah`,
  `diubah dan ditambah`, `CHANGES_OR_ADDS`), a pasal the text does not have yet is inserted;
  a law that enacts a Perppu that amended the same law adds no change of its own (UU 17/2016).

R1 matches capitals only (titles). Body text cites in title case (`Undang-Undang Nomor 4 Tahun
2009 tentang …`, [uu-grammar.md](uu-grammar.md#citation-forms)).

## Known gaps

Found while building this inventory, measured on BPK's PDFs with parser v17. The xfail tests
pass once the rewrite handles them.

| ID | Gap | Evidence | Cell | Test |
|---|---|---|---|---|
| G3 | List levels `a)` and `1)` are text of the level-2 item | Lampiran II items 94-95 | `list_item`'s `place`, after a line class for `a)` and `1)` | xfail `test_structure::test_third_and_fourth_list_levels_are_items` |
| G4 | `RANCANGAN` after the closing is glued to the last closing line (`Disahkan di Jakarta RANCANGAN`), and `ATAS` to the Penjelasan heading | S17 | `closing_gives_way` | none |
| G5 | A date read from `Djakarta, tanggal 23 Nopember 1945,` keeps the comma | C4 | outside: closing fields (C4) | none |
| G6 | `NOISE_RE` eats the word after `backspace`: a banner followed by `Pasal 1` leaves `1`, then dropped as a page number | P10 | outside: page cleanup (P10) | none |
| G7 | An amending law with Arabic pasal takes the amended law's first quoted heading that is in sequence for its own (UU 7/2021: Pasal 4 in BAB III) | [parser-review](parser-review-2026-11.md), v17 | `pasal` | none |
| G10 | A separate Penjelasan PDF whose heading is read inside a line is not opened: its text stays in the Lampiran before it | UU 9/2017: the stored text (v11) has `Tahun 2017 Nomor 190) PENJELASAN ATAS UNDANG-UNDANG … NOMOR 9 TAHUN 2017 …` as one Lampiran line; not re-read since, the file is not in the mirror | outside: page cleanup of the separate PDF | none |

## Design for the rewrite

### Candidates and evidence

**Grammar over classified lines.** Prototype (removed once the state machine replaced it; its code is `pipeline/scripts/grammar_prototype.py blocks` at commit 9abadd1c)
(lark LALR; each line classified by today's regexes, no sequence check; a context-free grammar
for front, body, closing, Penjelasan, Lampiran). On the 20 laws of `tests/regression.yaml`
(measured 2026-11-24, scans through their own text layer):

| Result | Laws |
|---|---|
| Same pasal count as the parser and the expected count | 13: UU 6/1964, 12/1964, 4/1971, 10/1980, 1/1981, 19/1997, 29/2007, 19/2001, 4/2009, 30/1947, 16/1947, 12/1971, 31/1999 |
| Parsed, wrong count | 3: UU 14/2013 (11 for 2), 2/2025 (31 for 2): quoted pasal of the amended law; UU 3/2019 (3 for 2): a reference on its own line |
| No parse | 4: UU 25/1956 (old chapter title), 2/1957 (`Bab Pertama` in quoted text), 18/2025 and 5/2026 (amending, OCR) |

The grammar does the easy part, which the parser already gets right. The rules that make the
other 7 pass (S1, S3, S4, S26-S30, S23) count, look ahead up to 400 lines or look at the title.
A context-free grammar cannot express them, so they would move into the classifier, which is
today's state machine under another name. Laws.Africa went the same way: Slaw (Treetop grammars
per country) is archived since 2022, and Indigo now imports with docpipe stages, one class per
rule (`indigo/pipelines/hier.py`: 29 stage classes, 19 of them `Identify…`), writing Bluebell for bluebell to parse.

**Table-driven state machine.** States: front, body, amending Pasal I, closing, certification,
Penjelasan, Lampiran. A table maps (state, line class) to an action and the next state, with
guards for the counters. Today the same machine is hidden in the order of 27 `if`s in
`Parser.step` and 7 mode flags; G1 and G2 (fixed by S47 and S46) were order bugs of exactly that kind (in a Lampiran a
closing line is checked first). A table makes "in Lampiran, a closing line is Lampiran text" one
visible cell, and each cell gets a test.

**Rule registry over the current code.** Name each rule above as a function and keep the order.
Cheapest, but the order stays implicit, so order bugs like G1 and G2 stay possible.

### Recommendation

Keep three layers and give each the shape its rules have:

1. Page cleanup (P1-P26) stays a pipeline of steps, as now.
2. Line classification (L1-L24) becomes a registry: one named predicate per class, each with
   the law that caused it and its test from this inventory. Classes are context-free, so this
   layer has no state. **Done** (`pdf/lines.py`): the structure layer reads `Line` objects (text
   and the classes it matched, with their fields).
3. Structure (S1-S33) becomes a table-driven state machine over the classified lines. Counters
   (last pasal, BAB, ayat, open lists) are guards on transitions, not flags. **Done**
   (`pdf/structure.py`, [Structure](#structure)): same output as v17 on every local input.

Still to do: fix G3, G4, G7 and G10, each in the cell the Known gaps table names (a fix changes
output, so it bumps `PARSER_VERSION`), then the [inline references](#inline-references) layer.

The regression set (20/20) and the tests listed here are the bar for each step of the rewrite.

### Changing the parser during the rewrite

A change to the parser starts with the next step of the rewrite. The three layers replaced the
`if` chain of the old `Parser.step` and its mode flags.

- `pipeline/tests/test_parser_rewrite_ratchet.py` keeps the structure layer a table: the old
  `Parser` stays gone, only the driver `step` reads the state, and the `if` statements of
  `pdf/structure.py` may only shrink. A new rule is a cell, or a guard of one, in the row of the
  state it belongs to; a new line class goes into the line registry.
- Lower `BASELINE_IFS` in the same commit as the shrink.
- Give every new or changed rule its inventory id, the law that caused it and its test in this
  file.
- The bar for each step is the regression set plus the inventory's tests, including the
  `xfail(strict=True)` ones the rewrite is meant to make pass.
- A step that keeps the output shows it with `pipeline/scripts/parser_identity.py`: the parser of
  `origin/main` and the working tree's on every local input (cached PDFs, stored texts) and on
  `--fuzz N` made-up documents (orders the laws hardly have), zero documents may differ.

### Inline references

A later layer links citations to `/akn/id/act/uu/2009/4` and to pasal eIds, written as Bluebell
`{{>href text}}` (`bluebell/akn.peg`, rule `ref`), which becomes Akoma Ntoso `<ref>`.

In every candidate this is a separate pass over the text of each finished block, after
structure, because resolving needs what structure knows: the pasal around a bare `ayat (1)`
(Lampiran II item 275), the pasal a Penjelasan block explains, and, inside an amending law's
Pasal I, that `Pasal 6` belongs to the amended law named at the start of Pasal I. With the state
machine the pass reads each block's path (BAB, pasal, ayat; Penjelasan or body; quoted or own).
With a grammar or a registry it reads the same from the tree or the block list. The layer does
not change the block structure, so it can be built after the rewrite and tested alone.

A grammar fits this layer, unlike the block structure: reference phrases are nested and
recursive (`ayat (1), Pasal 7 ayat (2) dan ayat (4), Pasal 12, dan Pasal 13 ayat (3)`, where
`ayat (4)` belongs to Pasal 7), they have ranges and exceptions, and they need no counting.
Prototype: `pipeline/scripts/refs_prototype.py` (lark LALR, run at each anchor such as `Pasal 4` or
`Undang-Undang`, keeping the longest prefix the grammar accepts through lark's interactive
parser). It reads all 7 example forms of Lampiran II items 44, 47, 272-276 and 283 as whole
phrases, and finds 1,054 phrases at 1,407 anchors in the stored texts of UU 4/2009 and UU
12/2011 in a fraction of a second (measured 2026-11-24; precision not yet checked by hand).
Indigo does the same for provision references (`indigo/analysis/refs/provision_refs.peg`, a
Canopy PEG run after regex matchers for whole works).

How it fits our code:

- The law part of the grammar takes R1's alternatives (`relations.CITE`) case-insensitively,
  and `relations.cite_id` turns a match into the target id; `relations.from_title` can then call
  the same grammar, so there is one citation grammar.
- `Undang-Undang ini` is the law itself; a kind without a number (`Peraturan Pemerintah`) gets
  no link.
- `akn/bluebell.py` writes the reference after escaping the text around it (`escape` escapes
  `{{` today).
