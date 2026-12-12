#!/usr/bin/env bash
set -euo pipefail

url="https://disha-pro-studio.disha-labs.workers.dev"
response_file="$(mktemp)"
trap 'rm -f "${response_file}"' EXIT

for attempt in $(seq 1 18); do
  status="$(curl --silent --show-error --max-time 20 --output "${response_file}" --write-out '%{http_code}' "${url}" 2>/dev/null || true)"
  if [[ "${status}" == "200" ]] &&
    grep -Fq "Disha Pro Studio" "${response_file}" &&
    grep -Fq 'lang="ar"' "${response_file}" &&
    grep -Fq 'dir="rtl"' "${response_file}"; then
    echo "PASS: public Worker returns HTTP 200 without authentication and serves the Arabic/RTL app."
    exit 0
  fi
  sleep 5
done

echo "Public Worker smoke failed (last HTTP status: ${status:-no response})." >&2
exit 1
