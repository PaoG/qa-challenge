#!/usr/bin/env bash
# Starts the clock. Run this right after you start your screen recording.
cd "$(dirname "$0")" || exit 1
mkdir -p submission

if [ -f submission/started_at.txt ]; then
  echo "The clock already started at $(cat submission/started_at.txt) (UTC), for the $(cat submission/role.txt 2>/dev/null) role."
  exit 0
fi

echo "Which role are you applying for?"
echo "  1) QA engineer (60 minutes)"
echo "  2) QA lead (90 minutes)"
read -r -p "Type 1 or 2: " choice
case "$choice" in
  1) role="QA engineer"; minutes=60 ;;
  2) role="QA lead"; minutes=90 ;;
  *) echo "Please run 'bash begin.sh' again and type 1 or 2."; exit 1 ;;
esac

echo "$role" > submission/role.txt
date -u +"%Y-%m-%dT%H:%M:%SZ" > submission/started_at.txt
echo
echo "The clock started at $(cat submission/started_at.txt) (UTC)."
echo "You have $minutes minutes as a $role. Open STORY.md, then start Part 1 in CANDIDATE.md."
