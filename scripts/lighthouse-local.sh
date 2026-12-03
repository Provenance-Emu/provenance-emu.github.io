#!/usr/bin/env bash
# Run Lighthouse against a local build of the site and print a Markdown summary.
#
#   bash scripts/lighthouse-local.sh            # homepage
#   bash scripts/lighthouse-local.sh / /plus/   # several pages
#
# Use it to compare scores before and after a change. Absolute numbers differ
# from production, because this server has no CDN, compression or HTTP/2.
# Results go to .lighthouseci/ (raw LHR JSON) and .lighthouseci/summary/.
# Needs Hugo extended, Node (for npx) and Chrome. LH_RUNS sets the run count
# (default 3) and LH_PORT the local port (default 8765).
set -euo pipefail

cd "$(dirname "$0")/.."
port="${LH_PORT:-8765}"
runs="${LH_RUNS:-3}"
[ "$#" -gt 0 ] || set -- /

build_dir="$(mktemp -d)"
server_pid=""
cleanup() {
  [ -n "$server_pid" ] && kill "$server_pid" 2>/dev/null || true
  rm -rf "$build_dir"
}
trap cleanup EXIT

echo "Building the site for http://localhost:$port/ ..." >&2
hugo --minify --baseURL "http://localhost:$port/" --destination "$build_dir" >&2

python3 -m http.server "$port" --bind 127.0.0.1 --directory "$build_dir" >/dev/null 2>&1 &
server_pid=$!
for _ in $(seq 1 50); do
  curl -sf -o /dev/null "http://localhost:$port/" && break
  sleep 0.2
done

urls=()
for path in "$@"; do
  urls+=("--url=http://localhost:$port/${path#/}")
done

rm -rf .lighthouseci
npx --yes @lhci/cli@0.16.1 collect "${urls[@]}" \
  --numberOfRuns="$runs" \
  --settings.chromeFlags="--headless=new --no-sandbox --disable-dev-shm-usage" >&2

python3 scripts/lighthouse-summary.py .lighthouseci .lighthouseci/summary
