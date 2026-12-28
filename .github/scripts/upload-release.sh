#!/usr/bin/env bash
# Upload the active release of a local corpus folder to a remote with rclone, then move the remote's
# active-release pointer. The order is the contract: every file of the release, then its ready
# marker (release-id), then the pointer. A reader that sees the pointer finds a complete release.
# The Pagefind index is left out: the browser reads it from the static assets, never from R2.
# Releases are immutable: re-uploading the same release only fills in what is missing.
# A release is thousands of small files, so the wait is per file, not for bandwidth: rclone's default
# of 4 at a time took 32 minutes for 15,116 files (2026-12-27).
#
# With --files-only the pointer stays where it is, so the live site does not change: the deploy sends
# the files while it builds the pages, then runs this again without it, which moves the pointer and
# sends whatever the first run did not.
#
# Usage: upload-release.sh [--files-only] <corpus-dir> <remote>
# Prints the release id.

set -euo pipefail

files_only=false
if [[ "${1:-}" == "--files-only" ]]; then
    files_only=true
    shift
fi

usage="usage: upload-release.sh [--files-only] <corpus-dir> <remote>"
corpus="${1:?$usage}"
remote="${2:?$usage}"
release="$(tr -d '\n' < "$corpus/active-release")"

if ! [[ "$release" =~ ^[a-f0-9]{64}$ ]]; then
    echo "invalid release id in $corpus/active-release: $release" >&2
    exit 1
fi

prefix="$remote/releases/$release"

if remote_release="$(rclone cat "$prefix/release-id")" &&
   [[ "$remote_release" == "$release" ]]; then
    echo "Release $release already exists. Skipping upload." >&2
else
    rclone copy "$corpus/releases/$release" "$prefix" --immutable --checksum --transfers 32 --checkers 32 --exclude /release-id --exclude "/pagefind/**" --stats 10s --stats-one-line -v >&2
    rclone copyto "$corpus/releases/$release/release-id" "$prefix/release-id" --immutable --checksum >&2
fi

if [[ "$files_only" == false ]]; then
    rclone copyto "$corpus/active-release" "$remote/active-release" --ignore-times >&2
fi

echo "$release"
