#!/bin/sh
# Writes build-info.json so the deployed app can report which commit/pipeline built it (GET /health).
# Usage: sh scripts/write-build-info.sh <commit_sha> <pipeline_name>
set -eu
COMMIT="${1:-local}"
PIPELINE="${2:-local}"
BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
printf '{"commit":"%s","pipeline":"%s","builtAt":"%s"}\n' "$COMMIT" "$PIPELINE" "$BUILT_AT" > build-info.json
cat build-info.json
