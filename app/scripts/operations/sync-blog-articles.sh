#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-https://varnito.com}"
TIMEOUT_SECONDS="${TIMEOUT_SECONDS:-30}"

if [[ -z "${INTERNAL_API_SECRET:-}" ]]; then
  echo "INTERNAL_API_SECRET is required for the blog sync endpoint."
  exit 1
fi

URL="${BASE_URL}/api/internal/blog/sync"
CODE="$(curl --silent --show-error --max-time "$TIMEOUT_SECONDS" \
  --header "x-internal-api-secret: ${INTERNAL_API_SECRET}" \
  --output /tmp/blog-sync-response.json \
  --write-out "%{http_code}" \
  "$URL")"

if [[ "$CODE" != "200" ]]; then
  echo "[FAIL] ${URL} returned HTTP ${CODE}"
  cat /tmp/blog-sync-response.json
  exit 1
fi

printf '[OK] %s -> HTTP %s\n' "$URL" "$CODE"
cat /tmp/blog-sync-response.json
