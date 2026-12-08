#!/usr/bin/env bash
# Upload the rendered site of one app build for one corpus release, then point that build's
# Worker at the release (decision 0031). The order is the contract: the site files, then the
# pointer builds/<build>/release. The release itself must already be uploaded (upload-release.sh).
#
# The first publish of a build stores its static asset list (builds/<build>/assets.txt). A later
# publish of the same build (a data fix) must have rendered against the same assets, or the pages
# would ask for scripts the deployed Worker does not have; then nothing is changed.
#
# Usage: publish-site.sh <remote> <release> <build> <split-dir>
#   <split-dir> is the output of split-site.sh. Prints the release the build served before ("" if
#   none), for prune-releases.sh.

set -euo pipefail

usage="usage: publish-site.sh <remote> <release> <build> <split-dir>"
remote="${1:?$usage}"
release="${2:?$usage}"
build="${3:?$usage}"
split="${4:?$usage}"

if ! [[ "$release" =~ ^[a-f0-9]{64}$ ]]; then
    echo "invalid release id: $release" >&2
    exit 1
fi
if ! [[ "$build" =~ ^[a-f0-9]{40}$ ]]; then
    echo "invalid build (a commit id): $build" >&2
    exit 1
fi
if [[ "$(rclone cat "$remote/releases/$release/release-id")" != "$release" ]]; then
    echo "Release $release has no ready marker. Nothing published." >&2
    exit 1
fi

# On R2, rclone cat of a missing key succeeds with nothing (it reads the key as a folder), so an
# empty list means "not stored yet". A real list is never empty.
deployed="$(rclone cat "$remote/builds/$build/assets.txt" 2>/dev/null || true)"
if [[ -n "$deployed" ]]; then
    if ! diff <(printf '%s\n' "$deployed") "$split/assets.txt" >&2; then
        echo "The render of $build does not match its deployed assets. Nothing published." >&2
        exit 1
    fi
else
    rclone copyto "$split/assets.txt" "$remote/builds/$build/assets.txt" >&2
fi

previous="$(rclone cat "$remote/builds/$build/release" 2>/dev/null | tr -d '\n' || true)"

rclone copy "$split/site" "$remote/releases/$release/site/$build" --checksum --transfers 32 --checkers 32 \
    --stats 30s --stats-one-line -v >&2
printf '%s\n' "$release" | rclone rcat "$remote/builds/$build/release" >&2

echo "$previous"
