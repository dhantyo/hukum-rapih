#!/usr/bin/env bash
# Delete what neither the live Worker nor its rollback reads (decision 0031). Kept:
#   - builds/<live>/ and builds/<previous>/ (the Worker deployed before it); other builds go;
#   - the releases those two builds point at, the remote's active-release, and <replaced>: the
#     release the live build pointed at before this run, which isolates may still read for a
#     minute (the Worker's pointer cache);
# every other releases/<id>/ folder is deleted. Run it only after the Worker deploy (or the data
# fix) succeeded.
#
# Nothing is deleted unless the live build points at a release that has its ready marker. Only
# folders named by a release id (64 hex) or a build id (40 hex) are touched. Safe to re-run.
#
# Usage: prune-releases.sh [--dry-run] <remote> <live-build> <previous-build> <replaced-release>
#   <previous-build> and <replaced-release> may be empty.

set -euo pipefail

dry_run=false
if [[ "${1:-}" == "--dry-run" ]]; then
    dry_run=true
    shift
fi

usage="usage: prune-releases.sh [--dry-run] <remote> <live-build> <previous-build> <replaced-release>"
remote="${1:?$usage}"
live="${2:?$usage}"
previous="${3-}"
replaced="${4-}"
release_pattern='^[a-f0-9]{64}$'
build_pattern='^[a-f0-9]{40}$'

if ! [[ "$live" =~ $build_pattern ]]; then
    echo "invalid live build: $live" >&2
    exit 1
fi
if [[ -n "$previous" && ! "$previous" =~ $build_pattern ]]; then
    echo "invalid previous build: $previous" >&2
    exit 1
fi
if [[ -n "$replaced" && ! "$replaced" =~ $release_pattern ]]; then
    echo "invalid replaced release: $replaced" >&2
    exit 1
fi

release_of() {
    rclone cat "$remote/builds/$1/release" 2>/dev/null | tr -d '\n' || true
}

live_release="$(release_of "$live")"
if ! [[ "$live_release" =~ $release_pattern ]] ||
   [[ "$(rclone cat "$remote/releases/$live_release/release-id")" != "$live_release" ]]; then
    echo "Live build $live points at no ready release. Nothing pruned." >&2
    exit 1
fi

keep_builds=("$live")
keep_releases=("$live_release" "$replaced")
if [[ -n "$previous" ]]; then
    keep_builds+=("$previous")
    keep_releases+=("$(release_of "$previous")")
fi
keep_releases+=("$(rclone cat "$remote/active-release" 2>/dev/null | tr -d '\n' || true)")

kept() {
    local wanted="$1"
    shift
    local item
    for item in "$@"; do
        [[ "$item" == "$wanted" ]] && return 0
    done
    return 1
}

# Read both listings first: if either fails, nothing is deleted.
builds="$(rclone lsf "$remote/builds" --dirs-only 2>/dev/null || true)"
releases="$(rclone lsf "$remote/releases" --dirs-only)"

echo "Keeping builds ${keep_builds[*]} and releases $(printf '%s ' "${keep_releases[@]}" | xargs)."
deleted=0
delete() {
    if [[ "$dry_run" == true ]]; then
        echo "Would delete $1"
    else
        echo "Deleting $1"
        rclone purge "$remote/$1"
    fi
    deleted=$((deleted + 1))
}

while IFS= read -r entry; do
    id="${entry%/}"
    [[ "$id" =~ $build_pattern ]] || continue
    kept "$id" "${keep_builds[@]}" || delete "builds/$id"
done <<< "$builds"

while IFS= read -r entry; do
    [[ -n "$entry" ]] || continue
    id="${entry%/}"
    if ! [[ "$id" =~ $release_pattern ]]; then
        echo "Leaving releases/$entry (not a release id)."
        continue
    fi
    kept "$id" "${keep_releases[@]}" || delete "releases/$id"
done <<< "$releases"

if [[ "$dry_run" == true ]]; then
    echo "Dry run: $deleted folder(s) would be deleted."
else
    echo "Deleted $deleted folder(s)."
fi
