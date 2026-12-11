#!/usr/bin/env bash
# Switches how the practice AI model behaves.
#   bash qa-tools/ai-mode.sh normal    answers in about half a second
#   bash qa-tools/ai-mode.sh slow      takes 8 seconds to answer
#   bash qa-tools/ai-mode.sh failing   returns an error (503) every time
#   bash qa-tools/ai-mode.sh           shows the current mode
if [ -z "$1" ]; then
  curl -s http://localhost:8003/admin/mode; echo
else
  curl -s -X POST http://localhost:8003/admin/mode \
    -H "Content-Type: application/json" -d "{\"mode\": \"$1\"}"; echo
fi
