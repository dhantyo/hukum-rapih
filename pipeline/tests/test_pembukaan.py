"""The Pembukaan's parts named in the stored text and built into formula, recitals and citations
(akn/pembukaan.py, decision 0037, plan step 4)."""

from hukum_rapih.akn.build import to_akn_tree
from hukum_rapih.akn.pembukaan import mark
from hukum_rapih.corpus.reader_text import read_document
from hukum_rapih.pdf.stored import printed_lines
from hukum_rapih.pdf.structure import parse_lines

URI = "/akn/id/act/uu/2011/12"
# UU 12/2011's Pembukaan as stored before the parts were named
TEXT = """PREFACE
  UNDANG-UNDANG REPUBLIK INDONESIA NOMOR 12 TAHUN 2011 TENTANG PEMBENTUKAN PERATURAN PERUNDANG-UNDANGAN

PREAMBLE
  DENGAN RAHMAT TUHAN YANG MAHA ESA

  PRESIDEN REPUBLIK INDONESIA,

  Menimbang:

  BLOCKLIST
    ITEM a.
      bahwa untuk mewujudkan Indonesia sebagai negara hukum;

    ITEM b.
      bahwa perlu membentuk Undang-Undang tentang Pembentukan Peraturan Perundang-undangan;

  Mengingat: Pasal 20, Pasal 21, dan Pasal 22A Undang-Undang Dasar Negara Republik Indonesia Tahun 1945;

  Dengan Persetujuan Bersama: DEWAN PERWAKILAN RAKYAT REPUBLIK INDONESIA

  PRESIDEN REPUBLIK INDONESIA

  MEMUTUSKAN:

  Menetapkan: UNDANG-UNDANG TENTANG PEMBENTUKAN PERATURAN PERUNDANG-UNDANGAN.

BODY
  ART 1 -
    Undang-Undang ini mulai berlaku pada tanggal diundangkan.
"""


def preamble(text: str) -> list[str]:
    lines = text.split("\n")
    return [ln for ln in lines[lines.index("PREAMBLE") + 1:lines.index("BODY")] if ln.strip()]


def test_each_part_of_the_pembukaan_is_named():
    assert [ln for ln in preamble(mark(TEXT)) if not ln.startswith("    ")] == [
        "  P{name frasa} DENGAN RAHMAT TUHAN YANG MAHA ESA",
        "  P{name jabatan} PRESIDEN REPUBLIK INDONESIA,",
        "  BLOCKLIST{name menimbang}",
        ("  P{name mengingat} Mengingat: Pasal 20, Pasal 21, dan Pasal 22A Undang-Undang Dasar Negara Republik "
        "Indonesia Tahun 1945;"),
        "  P{name persetujuan} Dengan Persetujuan Bersama: DEWAN PERWAKILAN RAKYAT REPUBLIK INDONESIA",
        # the President named in the approval is no jabatan
        "  P{name persetujuan} PRESIDEN REPUBLIK INDONESIA",
        "  P{name keputusan} MEMUTUSKAN:",
        "  P{name keputusan} Menetapkan: UNDANG-UNDANG TENTANG PEMBENTUKAN PERATURAN PERUNDANG-UNDANGAN.",
    ]
    assert preamble(mark(TEXT))[3] == "    Menimbang:"          # the head opens its list


def test_a_marked_text_is_marked_once():
    assert mark(mark(TEXT)) == mark(TEXT)


def test_a_pembukaan_without_its_heads_is_left_unnamed():                      # the UUD 1945
    text = "PREAMBLE\n  Bahwa sesungguhnya kemerdekaan itu ialah hak segala bangsa.\n\nBODY\n  ART 1 -\n    Isi.\n"
    assert mark(text) == text


def test_named_parts_become_formula_recitals_and_citations():
    tree = to_akn_tree(mark(TEXT), URI)
    parts = [(el.tag.split("}")[1], el.get("name") or el.get("class")) for el in next(tree.iter("{*}preamble"))]
    assert parts == [("formula", "frasa"), ("formula", "jabatan"), ("recitals", "menimbang"),
                     ("citations", "mengingat"), ("formula", "persetujuan"), ("formula", "keputusan")]
    recitals = next(tree.iter("{*}recitals"))
    assert [r.findtext("{*}num") for r in recitals.iterfind("{*}recital")] == ["a.", "b."]
    assert "".join(recitals.find("{*}intro").itertext()) == "Menimbang:"


def shown(text: str) -> list:
    """The preamble as the reader shows it, without the element ids (the site uses none there)
    and the links a named Mengingat or Menimbang adds (tests/test_cites.py)."""
    def without_ids(node):
        if isinstance(node, dict):
            return {k: without_ids(v) for k, v in node.items() if k not in ("eId", "links")}
        return [without_ids(v) for v in node] if isinstance(node, list) else node

    return without_ids(read_document(to_akn_tree(text, URI)).preamble)


def heads(nodes: list) -> list:
    """Each node's heading, or its tag, with those of the parts under it."""
    return [(n.get("heading", n["tag"]), heads(n["children"])) if n.get("heading") else n["tag"] for n in nodes]


def test_the_parser_reads_a_marked_text_as_before():
    assert printed_lines(mark(TEXT)) == printed_lines(TEXT)


def test_the_reader_shows_each_named_part_under_its_head():                     # decision 0072
    assert heads(shown(mark(TEXT))) == [
        "p", "p", ("Menimbang", ["blockList"]), ("Mengingat", ["p"]),
        ("Dengan Persetujuan Bersama", ["p", "p"]), ("MEMUTUSKAN", [("Menetapkan", ["p"])])]
    assert heads(shown(TEXT)) == ["p"] * 3 + ["blockList"] + ["p"] * 5     # a text not marked: as before


def test_mendengar_opens_its_own_part_after_mengingat():                        # Perppu 44/1960
    doc = parse_lines(["Mengingat : 1. Pasal 5 Undang-Undang Dasar;", "2. Undang-undang No. 74 tahun 1957;",
                       "Mendengar : Musyawarah Kabinet Kerja;", "MEMUTUSKAN :", "Pasal 1", "Isi."])
    assert [b.label for b in doc.blocks if b.kind == "preamble"] == ["Mengingat", "Mendengar", "MEMUTUSKAN"]


def test_a_list_under_memutuskan_and_a_repeated_head_keep_their_parts():
    """A numbered decision stays a list in its formula (UU 20/1952); a second "Menimbang:" opens
    recitals of its own, keeping its head (UU 26/2009 prints it over its Mengingat list)."""
    text = TEXT.replace("  Mengingat: Pasal 20, Pasal 21, dan Pasal 22A Undang-Undang Dasar Negara Republik "
                        "Indonesia Tahun 1945;\n",
                        "  Menimbang:\n\n  BLOCKLIST\n    ITEM 1.\n      Pasal 5 ayat (1);\n\n").replace(
        "  MEMUTUSKAN:\n", "  MEMUTUSKAN:\n\n  BLOCKLIST\n    ITEM a.\n      Membatalkan peraturan lama.\n\n")
    tree = to_akn_tree(mark(text), URI)
    assert [el.get("class") for el in tree.iter("{*}recitals")] == ["menimbang", "menimbang"]
    assert heads(shown(mark(text)))[2:4] == [("Menimbang", ["blockList"]), ("Menimbang", ["blockList"])]
    assert heads(shown(mark(text)))[-1] == ("MEMUTUSKAN", ["blockList", ("Menetapkan", ["p"])])


def test_a_number_printed_again_in_the_mengingat_gets_an_id_of_its_own():        # PP 6/1967
    mengingat = ("  Mengingat:\n\n  BLOCKLIST\n    ITEM 1.\n      Pasal 5 ayat (2) Undang-undang Dasar;\n\n"
                 "    ITEM 2.\n      Keputusan Menteri Perindustrian Tekstil:\n\n"
                 "    ITEM 1.\n      Nomor 45/M/Kpts/XII/65;\n\n")
    text = TEXT.replace("  Mengingat: Pasal 20, Pasal 21, dan Pasal 22A Undang-Undang Dasar Negara Republik Indonesia "
                        "Tahun 1945;\n\n", mengingat)
    citations = next(to_akn_tree(mark(text), URI).iter("{*}citations")).iterfind("{*}citation")
    assert [c.get("eId") for c in citations] == ["preamble__cits_1__cit_1", "preamble__cits_1__cit_2",
                                                 "preamble__cits_1__cit_1_2"]
