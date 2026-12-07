"""Build the manifest that tells the static dashboard which snapshots exist.

The frontend cannot list a directory on GitHub Pages, so it reads
``status/index.json`` instead of probing day by day (which produced a burst of
404 responses).  This module stays dependency-free and Python 3.9 compatible so
the daily GitHub Action can keep using the system interpreter setup.
"""

import json
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, Optional

SNAPSHOT_NAME = re.compile(r"(science|general)_([0-9]{8})\.json")
CATEGORIES = ("science", "general")
INDEX_VERSION = 1


def _valid_date_key(date_key: str) -> bool:
    try:
        datetime.strptime(date_key, "%Y%m%d")
    except ValueError:
        return False
    return True


def build_snapshot_index(
    names: Iterable[str], generated_at: Optional[str] = None
) -> Dict[str, Any]:
    """Return the manifest for the snapshot file names supplied by the caller."""
    files = {category: {} for category in CATEGORIES}
    for name in names:
        match = SNAPSHOT_NAME.fullmatch(name)
        if match is None:
            continue

        category, date_key = match.groups()
        if not _valid_date_key(date_key):
            continue
        files[category][date_key] = name

    categories = {}
    for category in CATEGORIES:
        by_date = files[category]
        dates = sorted(by_date, reverse=True)
        categories[category] = {
            "dates": dates,
            "files": {date_key: by_date[date_key] for date_key in dates},
        }

    return {
        "version": INDEX_VERSION,
        "generated_at": generated_at
        or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "categories": categories,
    }


def write_snapshot_index(status_dir: Path) -> Path:
    """Atomically write ``status/index.json`` and return its path."""
    status_dir = Path(status_dir)
    names = (
        entry.name for entry in status_dir.iterdir() if entry.is_file()
    )
    index = build_snapshot_index(names)
    target = status_dir / "index.json"

    descriptor, temp_name = tempfile.mkstemp(
        dir=str(status_dir), prefix=".index-", suffix=".tmp"
    )
    temp_path = Path(temp_name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            json.dump(index, stream, indent=2, ensure_ascii=False)
            stream.write("\n")
        os.replace(temp_path, target)
    finally:
        # mkstemp created the file; remove it if replace failed or was skipped.
        if temp_path.exists():
            temp_path.unlink()

    return target
