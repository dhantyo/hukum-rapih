import json

from hukum_rapih.corpus.rag import _chunks, export_rag_chunks


def _text(number: str, content: str) -> dict:
    eid = f"art_{number}"
    return {
        "preface": [],
        "preamble": [],
        "body": [
            {
                "tag": "article",
                "num": number,
                "eId": eid,
                "children": [{"tag": "p", "text": content, "children": []}],
            }
        ],
        "conclusions": [],
        "penjelasan": [],
        "anchors": {eid: f"pasal-{number.lower()}"},
    }


def _law(path: str, title: str, citation: str, text: dict) -> dict:
    return {
        "path": path,
        "title": title,
        "subject": title,
        "cite": citation,
        "date": "2008-04-21",
        "status": "berlaku",
        "text": text,
    }


def test_rag_export_uses_current_merged_text_and_keeps_standalone_amendments(
    tmp_path,
):
    stage = tmp_path / "stage"
    law = stage / "laws" / "uu" / "11" / "2008"
    law.mkdir(parents=True)
    (law / "index.json").write_text(
        json.dumps(
            _law(
                "/uu/11/2008",
                "Undang-Undang Nomor 11 Tahun 2008",
                "UU 11/2008",
                _text("1", "Wording as originally enacted."),
            )
        ),
        encoding="utf-8",
    )
    law = stage / "laws" / "uu" / "19" / "2016"
    law.mkdir(parents=True)
    (law / "index.json").write_text(
        json.dumps(
            _law(
                "/uu/19/2016",
                "Undang-Undang Nomor 19 Tahun 2016",
                "UU 19/2016",
                _text("1", "Amending act text."),
            )
        ),
        encoding="utf-8",
    )

    latest = stage / "collections" / "ite"
    latest.mkdir(parents=True)
    (latest / "latest.json").write_text(
        json.dumps(
            {
                "title": "UU ITE",
                "baseTitle": "Undang-Undang Nomor 11 Tahun 2008",
                "base": {"href": "/uu/11/2008", "label": "UU 11/2008"},
                "date": "2024-01-02",
                "status": {"key": "berlaku", "label": "Berlaku"},
                "incomplete": False,
                "text": _text("1", "Wording in the latest consolidated law."),
            }
        ),
        encoding="utf-8",
    )

    assert export_rag_chunks(stage) == "Exported 2 RAG passages"
    passages = [
        json.loads(line)
        for line in (stage / "rag" / "chunks.jsonl").read_text(encoding="utf-8").splitlines()
    ]

    assert {passage["citation"] for passage in passages} == {"UU 11/2008", "UU 19/2016"}
    merged = next(passage for passage in passages if passage["citation"] == "UU 11/2008")
    assert merged["text"] == "Pasal 1. Wording in the latest consolidated law."
    assert merged["title"] == "Undang-Undang Nomor 11 Tahun 2008 (UU ITE)"
    assert merged["law"] == "/uu/11/2008/"
    assert merged["href"] == "/uu/11/2008/#pasal-1"
    assert merged["effective_date"] == "2024-01-02"


def test_a_long_pasal_is_split_where_an_ayat_starts():
    # 2026-12-28: UU 11/2008 Pasal 45 ayat (4) was cut between the offence and its penalty
    first = "Pasal 45. (1) " + "ketentuan pertama " * 60 + "berakhir."
    second = "(2) Setiap Orang sebagaimana dimaksud pada ayat (1) huruf a " + "dipidana " * 60 + "selesai."

    assert _chunks(f"{first} {second}") == [first, second]


def test_long_passages_are_split_without_dropping_the_ending():
    text = "Pasal 1. " + ("ketentuan hukum. " * 150) + "Kalimat terakhir."

    chunks = _chunks(text)

    assert len(chunks) > 1
    assert all(0 < len(chunk) <= 1400 for chunk in chunks)
    assert chunks[0].startswith("Pasal 1.")
    assert any(chunk.endswith("Kalimat terakhir.") for chunk in chunks)
