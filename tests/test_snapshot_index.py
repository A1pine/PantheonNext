"""Unit tests for snapshot_index.py."""

import json
import os
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import snapshot_index


class BuildSnapshotIndexTests(unittest.TestCase):
    def test_empty_directory_lists_both_categories(self):
        index = snapshot_index.build_snapshot_index(
            [], generated_at="2026-12-08T12:00:00Z"
        )

        self.assertEqual(index["version"], 1)
        self.assertEqual(index["generated_at"], "2026-12-08T12:00:00Z")
        self.assertEqual(
            index["categories"],
            {
                "science": {"dates": [], "files": {}},
                "general": {"dates": [], "files": {}},
            },
        )

    def test_lists_snapshot_files_in_descending_date_order(self):
        index = snapshot_index.build_snapshot_index(
            [
                "science_20261206.json",
                "general_20261208.json",
                "science_20261208.json",
                "general_20261207.json",
            ],
            generated_at="2026-12-08T16:00:00Z",
        )

        self.assertEqual(
            index["categories"]["science"]["dates"], ["20261208", "20261206"]
        )
        self.assertEqual(
            index["categories"]["science"]["files"],
            {
                "20261208": "science_20261208.json",
                "20261206": "science_20261206.json",
            },
        )
        self.assertEqual(
            index["categories"]["general"]["dates"], ["20261208", "20261207"]
        )

    def test_ignores_manifest_temp_files_and_invalid_names(self):
        index = snapshot_index.build_snapshot_index(
            [
                "index.json",
                ".index-abcd.tmp",
                "notes.json",
                "Science_20261208.json",
                "science_2026120.json",
                "science_20261208.json.bak",
                "science_20261208.json",
            ],
            generated_at="2026-12-08T16:00:00Z",
        )

        self.assertEqual(
            index["categories"]["science"],
            {
                "dates": ["20261208"],
                "files": {"20261208": "science_20261208.json"},
            },
        )
        self.assertEqual(index["categories"]["general"]["dates"], [])

    def test_ignores_impossible_calendar_dates(self):
        index = snapshot_index.build_snapshot_index(
            [
                "science_20241340.json",
                "science_20260230.json",
                "general_20261208.json",
            ],
            generated_at="2026-12-08T16:00:00Z",
        )

        self.assertEqual(index["categories"]["science"]["dates"], [])
        self.assertEqual(index["categories"]["general"]["dates"], ["20261208"])

    def test_default_generated_at_is_utc_iso8601(self):
        index = snapshot_index.build_snapshot_index([])

        self.assertRegex(
            index["generated_at"], re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
        )


class WriteJsonAtomicTests(unittest.TestCase):
    def setUp(self):
        self._temp_dir = tempfile.TemporaryDirectory()
        self.directory = Path(self._temp_dir.name)

    def tearDown(self):
        self._temp_dir.cleanup()

    def test_writes_and_replaces_json_without_temp_leftovers(self):
        target = self.directory / "payload.json"

        snapshot_index.write_json_atomic(target, {"value": 1})
        snapshot_index.write_json_atomic(target, {"value": 2})

        self.assertEqual(json.loads(target.read_text(encoding="utf-8")), {"value": 2})
        self.assertEqual(
            [path.name for path in self.directory.glob(".*.tmp")], []
        )

    @unittest.skipIf(os.name == "nt", "POSIX permission bits are unavailable")
    def test_new_file_is_world_readable(self):
        target = self.directory / "payload.json"

        snapshot_index.write_json_atomic(target, {"value": 1})

        self.assertEqual(os.stat(target).st_mode & 0o777, 0o644)

    @unittest.skipIf(os.name == "nt", "POSIX permission bits are unavailable")
    def test_new_file_honors_umask(self):
        target = self.directory / "payload.json"
        previous_umask = os.umask(0o077)
        try:
            snapshot_index.write_json_atomic(target, {"value": 1})
        finally:
            os.umask(previous_umask)

        self.assertEqual(os.stat(target).st_mode & 0o777, 0o600)

    @unittest.skipIf(os.name == "nt", "POSIX permission bits are unavailable")
    def test_existing_permissions_are_preserved(self):
        target = self.directory / "payload.json"
        target.write_text("{}", encoding="utf-8")
        os.chmod(target, 0o640)

        snapshot_index.write_json_atomic(target, {"value": 1})

        self.assertEqual(os.stat(target).st_mode & 0o777, 0o640)

    def test_failed_replace_preserves_previous_file(self):
        target = self.directory / "payload.json"
        snapshot_index.write_json_atomic(target, {"value": 1})

        with patch.object(
            snapshot_index.os, "replace", side_effect=OSError("disk full")
        ):
            with self.assertRaises(OSError):
                snapshot_index.write_json_atomic(target, {"value": 2})

        self.assertEqual(json.loads(target.read_text(encoding="utf-8")), {"value": 1})
        self.assertEqual(
            [path.name for path in self.directory.glob(".*.tmp")], []
        )


class WriteSnapshotIndexTests(unittest.TestCase):
    def setUp(self):
        self._temp_dir = tempfile.TemporaryDirectory()
        self.status_dir = Path(self._temp_dir.name)

    def tearDown(self):
        self._temp_dir.cleanup()

    def _snapshot_names(self):
        return sorted(path.name for path in self.status_dir.iterdir())

    def test_writes_manifest_atomically_without_temp_leftovers(self):
        (self.status_dir / "science_20261208.json").write_text("[]", encoding="utf-8")
        (self.status_dir / "general_20261208.json").write_text("[]", encoding="utf-8")

        target = snapshot_index.write_snapshot_index(self.status_dir)

        self.assertEqual(target, self.status_dir / "index.json")
        self.assertEqual(
            self._snapshot_names(),
            [
                "general_20261208.json",
                "index.json",
                "science_20261208.json",
            ],
        )
        with target.open(encoding="utf-8") as stream:
            payload = json.load(stream)
        self.assertEqual(
            payload["categories"]["science"]["dates"], ["20261208"]
        )
        self.assertRegex(
            payload["generated_at"], r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$"
        )

    def test_rewrites_existing_manifest_with_latest_file_set(self):
        target = snapshot_index.write_snapshot_index(self.status_dir)
        self.assertEqual(
            json.loads(target.read_text(encoding="utf-8"))["categories"]["science"][
                "dates"
            ],
            [],
        )

        (self.status_dir / "science_20261208.json").write_text("[]", encoding="utf-8")
        snapshot_index.write_snapshot_index(self.status_dir)

        payload = json.loads(target.read_text(encoding="utf-8"))
        self.assertEqual(
            payload["categories"]["science"]["dates"], ["20261208"]
        )

    def test_failed_replace_keeps_previous_manifest_and_removes_temp_file(self):
        target = snapshot_index.write_snapshot_index(self.status_dir)
        previous = target.read_text(encoding="utf-8")
        (self.status_dir / "general_20261208.json").write_text("[]", encoding="utf-8")

        with patch.object(
            snapshot_index.os, "replace", side_effect=OSError("disk full")
        ):
            with self.assertRaises(OSError):
                snapshot_index.write_snapshot_index(self.status_dir)

        self.assertEqual(target.read_text(encoding="utf-8"), previous)
        self.assertEqual(
            [path.name for path in self.status_dir.glob(".index-*.tmp")], []
        )


if __name__ == "__main__":
    unittest.main()
