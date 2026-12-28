#!/usr/bin/env bash
# Bring the chat's Vectorize index in line with the remote's active release, sending only the passages
# that changed (pipeline/scripts/index_rag.py). The order is the contract: the chat is switched off
# (rag-active-release no longer names a release) and the pending state is saved before the index is
# touched; the new state, then the marker, are saved after. A run that stops halfway leaves the chat
# off and a state from which the next run repairs the index.
#
# Usage: index-rag.sh <remote> <work-dir>   (from pipeline/)

set -euo pipefail

usage="usage: index-rag.sh <remote> <work-dir>"
remote="${1:?$usage}"
work="${2:?$usage}"
mkdir -p "$work"

# Read the listing first: a failed listing must stop the run, not pass for a new index.
listing="$(rclone lsf "$remote" --files-only)"

release="$(rclone cat "$remote/active-release" | tr -d '\n')"
if ! [[ "$release" =~ ^[a-f0-9]{64}$ ]]; then
    echo "invalid active release: $release" >&2
    exit 1
fi

if grep -Fxq "rag-active-release" <<< "$listing" &&
   [[ "$(rclone cat "$remote/rag-active-release" | tr -d '\n')" == "$release" ]]; then
    echo "Release $release is already indexed."
    exit 0
fi

chunks="$work/chunks.jsonl"
rclone copyto "$remote/releases/$release/rag/chunks.jsonl" "$chunks"

pending_args=(--chunks "$chunks" --output "$work/pending.txt")
if grep -Fxq "rag-index-state.txt" <<< "$listing"; then
    rclone copyto "$remote/rag-index-state.txt" "$work/previous.txt"
    pending_args+=(--previous "$work/previous.txt")
fi
uv run python scripts/index_rag.py pending "${pending_args[@]}"

echo "updating" > "$work/marker"
rclone copyto "$work/marker" "$remote/rag-active-release" --ignore-times
rclone copyto "$work/pending.txt" "$remote/rag-index-state.txt" --ignore-times

uv run python scripts/index_rag.py update --chunks "$chunks" --state "$work/pending.txt" --output "$work/state.txt" >&2

rclone copyto "$work/state.txt" "$remote/rag-index-state.txt" --ignore-times
echo "$release" > "$work/marker"
rclone copyto "$work/marker" "$remote/rag-active-release" --ignore-times
echo "Indexed corpus release $release."
