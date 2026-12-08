#!/usr/bin/env bash
# Download the test pages from a deployed site and lay them out as the trial Worker reads them:
# <out>/trial-r2-pages/releases/trial/pages/{raw,gz,br}/<path>/index.html, plus the pointer.
#
# Usage: fetch-pages.sh <site-url> <out-dir>

set -euo pipefail

site="${1:?usage: fetch-pages.sh <site-url> <out-dir>}"
out="${2:?usage: fetch-pages.sh <site-url> <out-dir>}"
release=trial
pages=(
  uu/11/2020
  koleksi/bumn
  ruu/perampasan-aset/ruu_perampasan-aset_2026-11-19_draft-final
  ruu/perampasan-aset
  uu/11/2008
)

root="$out/trial-r2-pages"
mkdir -p "$root"
printf '%s\n' "$release" > "$root/active-release"

for page in "${pages[@]}"; do
  for variant in raw gz br; do
    mkdir -p "$root/releases/$release/pages/$variant/$page"
  done
  raw="$root/releases/$release/pages/raw/$page/index.html"
  curl -fsS -o "$raw" "$site/$page/"
  gzip -9 -c "$raw" > "$root/releases/$release/pages/gz/$page/index.html"
  brotli -q 11 -c "$raw" > "$root/releases/$release/pages/br/$page/index.html"
  printf '%s raw=%s gz=%s br=%s\n' "$page" \
    "$(stat -c %s "$raw")" \
    "$(stat -c %s "$root/releases/$release/pages/gz/$page/index.html")" \
    "$(stat -c %s "$root/releases/$release/pages/br/$page/index.html")"
done
