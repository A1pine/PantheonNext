"""Repository identity is case-insensitive across configs and snapshots."""

import unittest

from score import dedupe_repo_list, normalize_repo_name, snapshots_for


class RepoIdentityTests(unittest.TestCase):
    def test_normalize_repo_name(self):
        self.assertEqual(normalize_repo_name("  Org/Repo  "), "org/repo")
        self.assertEqual(normalize_repo_name(None), "")
        self.assertEqual(normalize_repo_name(""), "")

    def test_dedupe_keeps_first_spelling_and_order(self):
        self.assertEqual(
            dedupe_repo_list(["Org/Alpha", "org/beta", " org/alpha ", "ORG/BETA"]),
            ["Org/Alpha", "org/beta"],
        )

    def test_snapshots_for_resolves_config_case(self):
        data = {
            "org/repo": {"20261208": {"name": "Org/Repo"}},
        }

        self.assertEqual(
            snapshots_for(data, " ORG/REPO ")["20261208"]["name"], "Org/Repo"
        )
        self.assertEqual(snapshots_for(data, "missing/repo"), {})


if __name__ == "__main__":
    unittest.main()
