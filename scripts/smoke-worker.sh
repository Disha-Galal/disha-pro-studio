#!/usr/bin/env bash
set -euo pipefail

port=8787
log_file="$(mktemp)"
response_file="$(mktemp)"

node ./node_modules/wrangler/bin/wrangler.js dev \
  --config dist/server/wrangler.json \
  --local \
  --persist-to .wrangler/verify-state \
  --ip 127.0.0.1 \
  --inspector-port 0 \
  --port "${port}" >"${log_file}" 2>&1 &
worker_pid=$!

cleanup() {
  kill "${worker_pid}" 2>/dev/null || true
  wait "${worker_pid}" 2>/dev/null || true
  rm -f "${log_file}" "${response_file}"
}
trap cleanup EXIT

for _ in $(seq 1 45); do
  if ! kill -0 "${worker_pid}" 2>/dev/null; then
    cat "${log_file}" >&2
    exit 1
  fi
  if curl --fail --silent "http://127.0.0.1:${port}/" --output "${response_file}" &&
    grep -Fq "Disha Pro Studio" "${response_file}"; then
    echo "PASS: built Cloudflare Worker serves the Disha Pro Studio homepage."
    exit 0
  fi
  sleep 2
done

cat "${log_file}" >&2
echo "Built Cloudflare Worker did not serve the expected homepage." >&2
exit 1
