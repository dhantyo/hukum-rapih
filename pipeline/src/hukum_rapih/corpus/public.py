"""The files of the active release that the browser fetches as static files, written into the
public folder of the web app (``web/public``), which its build copies as it is:

    data/<release>/law-catalog.json     the law catalog the browser searches
    search-index/<release>/...          the Pagefind index of the search
    ask-index/<release>/...             the Pagefind index of the question page, when the stage has one

Only the active release is kept: every other release folder under those is removed, so the
build ships one release and a second run changes nothing.
"""

from __future__ import annotations

import shutil
from pathlib import Path

from .ask import ASK_INDEX
from .release import RELEASE_ID

CATALOG = "law-catalog.json"
INDEX = "pagefind"
DATA_DIR = "data"
INDEX_DIR = "search-index"
ASK_INDEX_DIR = "ask-index"


def write_public(stage: Path, public: Path, release: str) -> str:
    """Copy the catalog and the index of ``stage`` into ``public`` under ``release``; returns the
    report line."""
    catalog = public / DATA_DIR / release
    index = public / INDEX_DIR / release
    ask_index = public / ASK_INDEX_DIR / release
    for target in (catalog, index, ask_index):
        shutil.rmtree(target, ignore_errors=True)
    catalog.mkdir(parents=True)
    shutil.copy2(stage / CATALOG, catalog / CATALOG)
    shutil.copytree(stage / INDEX, index)
    if (stage / ASK_INDEX).is_dir():
        shutil.copytree(stage / ASK_INDEX, ask_index)
    for parent in (public / DATA_DIR, public / INDEX_DIR, public / ASK_INDEX_DIR):
        _remove_other_releases(parent, release)
    return f"public {public}: release {release}"


def _remove_other_releases(parent: Path, release: str) -> None:
    if not parent.is_dir():
        return
    for entry in parent.iterdir():
        if entry.is_dir() and entry.name != release and RELEASE_ID.fullmatch(entry.name):
            shutil.rmtree(entry)
