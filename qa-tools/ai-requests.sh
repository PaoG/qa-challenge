#!/usr/bin/env bash
# Shows the last requests the practice AI model received, as the AI
# provider would see them (like a provider's usage log).
curl -s http://localhost:8003/v1/requests | python -m json.tool
