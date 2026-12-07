"""Build the manifest that tells the static dashboard which snapshots exist.

The frontend cannot list a directory on GitHub Pages, so it reads
``status/index.json`` instead of probing day by day (which produced a burst of
404 responses).  This module stays dependency-free and Python 3.9 compatible so
the daily GitHub Action can keep using the system interpreter setup.
"""

import json
import os
import re
import stat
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


def _new_file_mode() -> int:
    """Return the permission bits a normal open() would use under the umask."""
    current_umask = os.umask(0)
    os.umask(current_umask)
    return 0o666 & ~current_umask


def write_json_atomic(file_path: Path, payload: Any) -> Path:
    """Write JSON through a temporary file so readers never see a partial file."""
    file_path = Path(file_path)
    try:
        previous_mode = stat.S_IMODE(file_path.stat().st_mode)
    except FileNotFoundError:
        previous_mode = None

    descriptor, temp_name = tempfile.mkstemp(
        dir=str(file_path.parent), prefix=f".{file_path.stem}-", suffix=".tmp"
    )
    temp_path = Path(temp_name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            json.dump(payload, stream, indent=2, ensure_ascii=False, default=str)
            stream.write("\n")
        # mkstemp defaults to 0600. Set the final mode before publishing so the
        # destination is never briefly unreadable and a chmod failure leaves the
        # previous file untouched.
        os.chmod(
            temp_path,
            previous_mode if previous_mode is not None else _new_file_mode(),
        )
        os.replace(temp_path, file_path)
    finally:
        # mkstemp created the file; remove it if replace failed or was skipped.
        if temp_path.exists():
            temp_path.unlink()

    return file_path


def write_snapshot_index(status_dir: Path) -> Path:
    """Atomically write ``status/index.json`` and return its path."""
    status_dir = Path(status_dir)
    names = (
        entry.name for entry in status_dir.iterdir() if entry.is_file()
    )
    index = build_snapshot_index(names)
    return write_json_atomic(status_dir / "index.json", index)
