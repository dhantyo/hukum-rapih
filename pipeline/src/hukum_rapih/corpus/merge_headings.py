"""The BAB, Bagian and Paragraf of a merged text (``headings.py`` reads what an amending law does to them).

An amending law's pasal are merged first; then each heading is put over its first pasal. ``apply`` works
on the tree of the reader's nodes and says what it did, or None when it finds no place for the heading."""

from __future__ import annotations

from .reader_text import Node

TAGS = {"bab": "chapter", "bagian": "part", "paragraf": "subpart"}
RANK = {"chapter": 0, "part": 1, "subpart": 2, "article": 3}
_ID = {"chapter": "chp", "part": "part", "subpart": "subpart"}
_SAME = {"Pertama": "Kesatu"}


def path_to(nodes: list[Node], pasal: str | None) -> list[Node]:
    """The units around ``pasal`` from the BAB down, and the pasal itself; empty when there is none."""
    for node in nodes:
        if node["tag"] == "article":
            if node.get("num") == pasal:
                return [node]
        elif node["tag"] in RANK and (rest := path_to(node["children"], pasal)):
            return [node, *rest]
    return []


def articles(nodes: list[Node]) -> list[Node]:
    """Every pasal under ``nodes`` in reading order."""
    return [a for n in nodes for a in ([n] if n["tag"] == "article" else articles(n["children"]) if n["tag"] in RANK
                                       else [])]


def _is(node: Node, tag: str, num: str | None) -> bool:
    return node["tag"] == tag and _SAME.get(node.get("num"), node.get("num")) == _SAME.get(num, num)


def _named(body: list[Node], heading: dict, around: list[Node]) -> Node | None:
    """The unit the instruction names: in the BAB (and Bagian) it gives, else in those of its pasal."""
    nodes = body
    for level, tag in TAGS.items():
        last = level == heading["level"]
        num = heading["num"] if last else heading[level]
        inside = next((n for n in around if n["tag"] == tag), None)
        found = next((n for n in nodes if _is(n, tag, num)), None) if num else inside
        if last:
            return found
        if found is None and tag == "chapter":
            return None
        nodes = found["children"] if found else nodes
    return None


def _renamed_ids(node: Node, parent: str) -> None:
    if node["tag"] not in RANK:
        return
    name = "art" if node["tag"] == "article" else _ID[node["tag"]]
    node["eId"] = f"{parent}__{name}_{node.get('num')}".removeprefix("__").replace(" ", "-")
    if node["tag"] != "article":
        for child in node["children"]:
            _renamed_ids(child, node["eId"])


def _cut(unit: Node, article: Node) -> list[Node]:
    """Take what stands from ``article`` on out of ``unit``. A unit inside it that starts there goes whole; of
    one that started before, only its pasal go, since that unit ends where the new one begins."""
    at = next(i for i, n in enumerate(unit["children"]) if any(a is article for a in articles([n])))
    inner = unit["children"][at]
    whole = inner is article or articles([inner])[0] is article
    tail = unit["children"][at:] if whole else [*_cut(inner, article), *unit["children"][at + 1:]]
    unit["children"] = unit["children"][:at if whole else at + 1]
    return tail


def _new_unit(body: list[Node], heading: dict, path: list[Node]) -> Node | None:
    """A unit from its first pasal to the end of the one that pasal stood in."""
    tag, article = TAGS[heading["level"]], path[-1]
    above = [n for n in path if RANK[n["tag"]] < RANK[tag]]
    home = above[-1]["children"] if above else body
    child = path[len(above)]
    at = next(i for i, n in enumerate(home) if n is child)
    new: Node = {"tag": tag, "num": heading["num"], "heading": heading["title"], "children": []}
    starts = articles([child])[0] is article
    if child["tag"] == tag and starts:            # put in before a unit whose first pasal it takes
        order = [a.get("num") for a in articles([child])]
        if heading["until"] not in order[1:]:
            return None
        moved = articles([child])[:order.index(heading["until"])]
        _remove(child, moved)
        new["children"] = moved
        home.insert(at, new)
    else:
        if child["tag"] == tag:
            end = at + 1
        else:                                     # to the next heading of its level or a higher one
            end = next((i for i in range(at + 1, len(home)) if RANK.get(home[i]["tag"], 9) <= RANK[tag]), len(home))
        rest = home[at + 1:end]
        tail = [child] if starts else _cut(child, article)
        new["children"] = [*tail, *rest]
        home[at:end] = [new] if starts else [child, new]
    _renamed_ids(new, above[-1]["eId"] if above else "")
    _follow(home, new, heading["after"])
    return new


def _follow(home: list[Node], new: Node, after: str | None) -> None:
    """Put ``new`` behind the unit the instruction names, where its pasal are numbered before that one's:
    Bab XIIA with Pasal 119A between Bab XII (Pasal 120) and Bab XIII (UU 14/2025)."""
    at = next((i for i, n in enumerate(home) if _is(n, new["tag"], after)), -1)
    mine = next(i for i, n in enumerate(home) if n is new)
    if at > mine:
        home.insert(at + 1, new)
        del home[mine]


def _remove(unit: Node, gone: list[Node]) -> None:
    unit["children"] = [n for n in unit["children"] if not any(n is a for a in gone)]
    for child in unit["children"]:
        if child["tag"] in RANK and child["tag"] != "article":
            _remove(child, gone)


def _take_first(body: list[Node], unit: Node, pasal: str | None) -> None:
    """Move ``pasal`` into ``unit`` when it was put in right before it: the instruction that renames the BAB
    comes before the one that adds the pasal (UU 18/2025: BAB II, then Pasal 1A)."""
    order = articles(body)
    own = articles([unit])
    before = order.index(own[0]) - 1 if own else -1
    if before < 0 or order[before].get("num") != pasal:
        return
    article, home = order[before], path_to(body, pasal)[-2:-1]
    siblings = home[0]["children"] if home else body
    del siblings[next(i for i, n in enumerate(siblings) if n is article)]
    unit["children"].insert(0, article)
    _renamed_ids(article, unit["eId"])


def _drop_title(body: list[Node], unit: Node, heading: dict) -> str | None:
    """A Bagian or Paragraf without its title is no unit: its pasal stand in the one above."""
    if unit["tag"] == "chapter":
        return None
    above = path_to(body, articles([unit])[0].get("num"))
    parent = above[next(i for i, n in enumerate(above) if n is unit) - 1]
    at = next(i for i, n in enumerate(parent["children"]) if n is unit)
    parent["children"][at:at + 1] = unit["children"]
    for child in unit["children"]:
        _renamed_ids(child, parent["eId"])
    return "judul_dihapus"


def _end(body: list[Node], unit: Node) -> str:
    """A unit that ends; what still has a text goes to the BAB before it (UUD 1945: Pasal 16 to Bab III)."""
    left = [a for a in unit["children"] if a["tag"] == "article" and a["children"]]
    at = next((i for i, n in enumerate(body) if n is unit), 0)
    if left and at:
        unit["children"] = [n for n in unit["children"] if not any(n is a for a in left)]
        body[at - 1]["children"] += left
        for article in left:
            _renamed_ids(article, body[at - 1]["eId"])
    return "dihapus"


def apply(body: list[Node], heading: dict) -> tuple[Node | None, str] | None:
    """The unit ``heading`` was given to and what that did: disisipkan, diubah, dinomori or dihapus; no unit
    when only a title went. None when the heading has no place in ``body``."""
    path = path_to(body, heading["first"])
    around = path[:-1]
    unit = _named(body, heading, around)
    if heading["change"] in ("judul_dihapus", "dihapus"):
        if unit is None:
            return None
        if heading["change"] == "dihapus":
            return unit, _end(body, unit)
        return (None, done) if (done := _drop_title(body, unit, heading)) else None
    tag = TAGS[heading["level"]]
    here = next((n for n in around if n["tag"] == tag), None)
    if heading["change"] == "dinomori" and here is not None:
        here["num"], here["heading"] = heading["num"], heading["title"]
        return here, "dinomori"
    if heading["change"] == "disisipkan" and unit is not here:
        unit = None                               # another BAB's Bagian of the same number
    if unit is not None:
        unit["heading"] = heading["title"]
        _take_first(body, unit, heading["first"])
        return unit, "diubah"
    new = _new_unit(body, heading, path) if path else None
    return (new, "disisipkan") if new is not None else None
