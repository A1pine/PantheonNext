#!/usr/bin/env bash
# PantheonNext — local preview helper
#
# Usage:
#   ./run_local.sh               # serve the dashboard at http://localhost:8000
#   ./run_local.sh 9000          # serve on a custom port
#   ./run_local.sh --refresh     # fetch GitHub data, recompute scores, then serve
#
# --refresh needs a GitHub token in $PANTHEON_TOKEN. Viewing existing data needs
# no token and no Python packages: the dashboard is a static site.
set -euo pipefail
cd "$(dirname "$0")"

PORT="8000"
REFRESH=0
for arg in "$@"; do
  case "$arg" in
    --refresh) REFRESH=1 ;;
    -h|--help) grep '^# ' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) PORT="$arg" ;;
  esac
done

if [[ "$REFRESH" == "1" ]]; then
  if [[ -z "${PANTHEON_TOKEN:-}" ]]; then
    echo "ERROR: --refresh requires PANTHEON_TOKEN to be set." >&2
    echo "Create a GitHub token (classic, scope: public_repo) and run:" >&2
    echo "  export PANTHEON_TOKEN=ghp_xxxxxxxx" >&2
    exit 1
  fi

  if [[ ! -x ".venv/bin/python" ]]; then
    echo "[setup] creating .venv ..."
    python3 -m venv .venv
  fi
  .venv/bin/pip install --quiet --upgrade pip
  .venv/bin/pip install --quiet requests tenacity python-dateutil

  echo "[refresh] fetching repo stats ..."
  .venv/bin/python fetch_stats.py
  echo "[refresh] recomputing heat scores ..."
  .venv/bin/python score.py
fi

echo "[serve] http://localhost:${PORT}/"
echo "        #/overview/science · #/rankings/science · #/method"
echo "        Ctrl+C to stop"
exec python3 -m http.server "${PORT}"
