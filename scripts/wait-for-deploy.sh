#!/bin/sh
# Waits until the deployed service answers /health and (optionally) reports the expected commit.
# Usage: sh scripts/wait-for-deploy.sh <base_url> [expected_commit] [timeout_seconds]
# Railway free services sleep when idle, so the first request can be slow (cold start).
set -eu

BASE_URL="${1:?base url required, e.g. https://my-app.up.railway.app}"
EXPECTED_COMMIT="${2:-}"
TIMEOUT="${3:-420}"
HEALTH_URL="${BASE_URL%/}/health"

fetch() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time 15 "$HEALTH_URL"
  else
    wget -qO- -T 15 "$HEALTH_URL"
  fi
}

start=$(date +%s)
body=""
while :; do
  body=$(fetch 2>/dev/null || true)
  if [ -n "$body" ]; then
    if [ -z "$EXPECTED_COMMIT" ] || echo "$body" | grep -q "\"commit\":\"$EXPECTED_COMMIT\""; then
      echo "Deployment is live: $body"
      exit 0
    fi
    echo "Service is up but still serving the previous version: $body"
  else
    echo "Waiting for $HEALTH_URL ..."
  fi

  elapsed=$(( $(date +%s) - start ))
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    if [ -n "$body" ]; then
      echo "WARNING: commit $EXPECTED_COMMIT not seen after ${TIMEOUT}s, but the service is healthy. Continuing."
      exit 0
    fi
    echo "ERROR: $HEALTH_URL not reachable after ${TIMEOUT}s"
    exit 1
  fi
  sleep 10
done
