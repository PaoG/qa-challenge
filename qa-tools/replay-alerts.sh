#!/usr/bin/env bash
# Shows when each alert rule would have paged last week.
# Usage: bash qa-tools/replay-alerts.sh [rules file]
cd "$(dirname "$0")/.." || exit 1
python qa-tools/replay_alerts.py "$@"
