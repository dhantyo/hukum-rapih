#!/usr/bin/env bash
# Split a built web/dist/client into what the deploy uploads where (decision 0031):
#   <out>/site/        every rendered page (<path>/index.html, from dist/prerender-report.json)
#                      and baked result (_static/), brotli compressed under their own names, for
#                      R2 releases/<release>/site/<build>/
#   <out>/assets.txt   sha256 and path of every file left in dist/client, the Worker's static
#                      assets; a re-render for a data fix must produce the same list
# The pages and baked results are moved out of dist/client, so the Worker never serves them as
# assets.
#
# Usage: split-site.sh <dist-client> <out>

set -euo pipefail

client="${1:?usage: split-site.sh <dist-client> <out>}"
out="${2:?usage: split-site.sh <dist-client> <out>}"
site="$out/site"

if [[ -e "$site" ]]; then
    echo "$site already exists" >&2
    exit 1
fi
mkdir -p "$site"

# Each written page goes to <path>/index.html, the key the Worker reads, also when the crawler
# named the file after the path (a path ending in a dotted draft pair).
report="$client/../prerender-report.json"
jq -r '.pages[] | select(.written) | [.filename, (.path | sub("/?$"; "/"))] | @tsv' "$report" |
    while IFS=$'\t' read -r file path; do
        mkdir -p "$site$path"
        mv "$client/$file" "$site${path}index.html"
    done
if [[ -d "$client/_static" ]]; then
    mv "$client/_static" "$site/_static"
fi
find "$client" -depth -type d -empty -delete

# Brotli at the highest level: compressed once here, served as stored on every request.
find "$site" -type f -print0 | xargs -0 -P "$(nproc)" -n 16 brotli -q 11 -f -j -S .br
find "$site" -type f -name '*.br' -print0 | while IFS= read -r -d '' file; do
    mv "$file" "${file%.br}"
done

(cd "$client" && find . -type f -print0 | sort -z | xargs -0 sha256sum) > "$out/assets.txt"

pages="$(find "$site" -name index.html | wc -l)"
baked="$(find "$site" -path '*/_static/*' -type f | wc -l)"
printf 'pages=%s baked=%s bytes=%s assets=%s\n' "$pages" "$baked" \
    "$(du -sb "$site" | cut -f1)" "$(wc -l < "$out/assets.txt")"
