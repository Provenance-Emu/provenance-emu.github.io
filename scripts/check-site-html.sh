#!/usr/bin/env bash
# Check an existing Hugo build. Used by CI and the local site audit.
set -euo pipefail

ignore_urls='/localhost/,/twitter\.com/,/x\.com/,/fonts\.gstatic\.com/,/fonts\.googleapis\.com/,/discord\.gg/,/api\.github\.com/'
ignore_urls+=',/github\.com\/login/,/github\.com\/[^/]+\/[^/]+\/(releases\/download|commit|compare|pull|issues)\//'
ignore_urls+=',/objects\.githubusercontent\.com/,/s3.*amazonaws\.com/'
# Links to this site are written absolute (absURL). --swap-urls turns them back
# into local paths so a link to a page that is not built fails as a 404.
# /skins/ and /emulator-content-server/ are other repos' GitHub Pages project
# sites served under this domain, so they are not in this build.
ignore_urls+=',/provenance-emu\.com\/(skins|emulator-content-server)(\/|$)/'

# GitHub can return transient gateway errors during bulk external link checks.
# Keep checking the destinations so permanent errors such as 404 still surface.
exec htmlproofer "${1:-./public}" "${@:2}" \
  --checks Links,Images,Scripts,OpenGraph \
  --ignore-urls "$ignore_urls" \
  --swap-urls '^https?\://(www\.)?provenance-emu\.com:' \
  --ignore-status-codes '0,429,999,403,502,503,504,522' \
  --ignore-files '/404\.html/,/release-2\.1\.0/,/\/categories\//,/\/tags\//'
