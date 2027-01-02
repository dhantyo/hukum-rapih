"""The rows and columns of a page's ruled tables as img2table finds them (decision 0085). Only the
grid is taken from it: each cell is read, and the table checked, in ``scan_tables.py``."""

from __future__ import annotations

import cv2
import numpy as np

Box = tuple[int, int, int, int]                         # left, top, right, bottom
Grid = list[tuple[Box, tuple[int, int, int, int]]]      # each cell's box; its row, column, rows, columns


def grids(gray: np.ndarray, unruled: bool = False) -> list[Grid]:
    """The cells of each table of the page, a cell over several rows or columns once. ``unruled``:
    columns told apart by the white between them, for the picture of a table alone; on a whole page
    that finds columns in prose."""
    from img2table.document import Image

    picture = cv2.imencode(".png", gray)[1].tobytes()
    return [_cells(table.content) for table in Image(src=picture).extract_tables(ocr=None, borderless_tables=unruled)]


def _cells(content: dict) -> Grid:
    """img2table repeats a merged cell in every place it covers."""
    places: dict[Box, list[tuple[int, int]]] = {}
    for row, cells in content.items():
        for col, cell in enumerate(cells):
            places.setdefault((cell.bbox.x1, cell.bbox.y1, cell.bbox.x2, cell.bbox.y2), []).append((row, col))
    found = []
    for box, covered in places.items():
        rows, cols = zip(*covered, strict=True)
        found.append((box, (min(rows), min(cols), max(rows) - min(rows) + 1, max(cols) - min(cols) + 1)))
    return found
