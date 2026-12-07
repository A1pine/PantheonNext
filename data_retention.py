"""Small, dependency-free date helpers for snapshot retention."""

from datetime import datetime, timedelta


def retention_cutoff(now, keep_days=8):
    """Return the newest date that is old enough to delete.

    Keeping eight files (D-7 through D) is intentional: score.py needs the
    exact D-7 snapshot for its seven-day window.
    """
    return (now - timedelta(days=keep_days)).date()
