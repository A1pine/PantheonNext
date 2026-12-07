"""Retention boundaries for the daily snapshot files."""

import unittest
from datetime import datetime

from data_retention import retention_cutoff


class RetentionCutoffTests(unittest.TestCase):
    def test_eight_kept_days_include_the_seven_day_window(self):
        cutoff = retention_cutoff(datetime(2026, 12, 8, 16, 0), keep_days=8)

        # Dates <= 2026-11-30 are deleted; 2026-12-01 (D-7) is kept.
        self.assertEqual(cutoff.isoformat(), "2026-11-30")

    def test_custom_keep_days(self):
        cutoff = retention_cutoff(datetime(2026, 12, 8, 16, 0), keep_days=2)

        self.assertEqual(cutoff.isoformat(), "2026-12-06")


if __name__ == "__main__":
    unittest.main()
