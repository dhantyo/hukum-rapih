#!/usr/bin/env bash
# Put the law chat on a test site of its own, from this checkout, with a few laws only: their passages
# fit the free plan of Vectorize (5 million stored dimensions, 4,882 passages). Nothing of the live
# site is read or changed. Safe to run again; only changed passages are sent.
#
# Usage: scripts/chat-test.sh build|index|deploy|delete
#   build    export the laws and build the site; needs no Cloudflare account
#   index    build, then bring the index in line; for a site that runs only on this computer
#   deploy   build, then create what is missing on Cloudflare, index the laws and deploy
#   delete   remove the test Worker and its index
#
# Log in first with `node_modules/.bin/wrangler login`. With several accounts, set
# CLOUDFLARE_ACCOUNT_ID.

set -euo pipefail

command="${1:?usage: scripts/chat-test.sh build|index|deploy|delete}"

LAWS=(
    uu/2026/uu_27_2026 pp/2021/pp_35_2021 uu/2004/uu_2_2004 uu/2011/uu_24_2011
    uu/1974/uu_1_1974 uu/2019/uu_16_2019 pp/1975/pp_9_1975 uu/2002/uu_23_2002
    uu/2014/uu_35_2014 uu/2016/uu_17_2016 uu/2004/uu_23_2004 uu/2022/uu_12_2022
    uu/2023/uu_1_2023 uu/2008/uu_11_2008 uu/2016/uu_19_2016 uu/2024/uu_1_2024
    uu/2022/uu_27_2022 uu/1999/uu_8_1999 uu/1999/uu_42_1999 pp/2019/pp_80_2019
    uu/2009/uu_22_2009 uu/2011/uu_1_2011 uu/2006/uu_23_2006 uu/2013/uu_24_2013
    uu/2007/uu_40_2007 pp/2021/pp_8_2021 uu/2008/uu_20_2008 uu/2016/uu_20_2016
    uu/2014/uu_33_2014 uu/2023/uu_6_2023 perppu/2022/perppu_2_2022
    uu/2011/uu_16_2011 uu/1999/uu_39_1999 uud uud-perubahan
)
# The laws this omnibus law changes hold its changes; of its own text only the pasal on small businesses are indexed.
PARTIAL_LAW="Perppu 2/2022"
PARTIAL_PASAL='Pasal (87|91|92)( Penjelasan)?'
# UUD 1945 is merged from its amendments, so they are exported, but their passages would only repeat it.
MERGED_LAW='Perubahan [^ ]+ UUD 1945'
MAX_PASSAGES=4882
WORKER="web-chat-test"
INDEX="hukum-rapih-law-rag-test"

cd "$(dirname "${BASH_SOURCE[0]}")/.."
export WRANGLER_HIDE_BANNER=true
wrangler=node_modules/.bin/wrangler
work="$PWD/.chat-test"
corpus="$work/corpus"
state="$work/rag-index-state.txt"
lock="$work/running"
export PYTHONUNBUFFERED=1

mkdir -p "$work"
if ! mkdir "$lock" 2> /dev/null; then
    echo "Another run is using $work. If none is, delete $lock and try again." >&2
    exit 1
fi
trap 'rm -rf "$lock"' EXIT

build() {
    rm -rf "$work/data" "$corpus"
    for law in "${LAWS[@]}"; do
        mkdir -p "$work/data/peraturan/$(dirname "$law")"
        cp -R "../data/peraturan/$law" "$work/data/peraturan/$law"
    done
    cp -R ../data/ruu "$work/data/ruu"
    cp -R ../data/bantuan-hukum ../data/kantor-hukum "$work/data/"

    (cd ../pipeline && uv run hukum-rapih --data-dir "$work/data" export-corpus --publish "$corpus" --public "$OLDPWD/public")
    release="$(tr -d '\n' < "$corpus/active-release")"
    chunks="$work/chunks.jsonl"
    PARTIAL_LAW="$PARTIAL_LAW" PARTIAL_PASAL="^$PARTIAL_PASAL\$" MERGED_LAW="^$MERGED_LAW\$" node -e '
        const { PARTIAL_LAW, PARTIAL_PASAL, MERGED_LAW } = process.env;
        const pasal = new RegExp(PARTIAL_PASAL, "u");
        const merged = new RegExp(MERGED_LAW, "u");
        const lines = require("node:fs").readFileSync(0, "utf8").trim().split("\n");
        const kept = lines.filter((line) => {
            const { citation, label } = JSON.parse(line);
            return !merged.test(citation) && (citation !== PARTIAL_LAW || pasal.test(label));
        });
        process.stdout.write(`${kept.join("\n")}\n`);' < "$corpus/releases/$release/rag/chunks.jsonl" > "$chunks"

    passages="$(wc -l < "$chunks" | tr -d ' ')"
    if (( passages > MAX_PASSAGES )); then
        echo "$passages passages do not fit the free plan ($MAX_PASSAGES): take a law out of LAWS." >&2
        exit 1
    fi

    HUKUM_CORPUS_DIR="$corpus" node_modules/.bin/vite build
}

account_id() {
    "$wrangler" whoami --json | node -e '
        const { accounts = [] } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
        if (accounts.length !== 1) {
            console.error(`Set CLOUDFLARE_ACCOUNT_ID: the login has ${accounts.length} accounts.`);
            process.exit(1);
        }
        console.log(accounts[0].id);'
}

create_missing() {
    if ! "$wrangler" vectorize get "$INDEX" > /dev/null 2>&1; then
        dimensions="$(sed -n 's/^EMBEDDING_DIMENSIONS = //p' ../pipeline/scripts/index_rag.py)"
        "$wrangler" vectorize create "$INDEX" --dimensions="$dimensions" --metric=cosine < /dev/null
        "$wrangler" vectorize create-metadata-index "$INDEX" --property-name=law --type=string
        rm -f "$state"
    fi
}

bring_in_line() {
    pending_args=(--chunks "$1" --output "$work/pending.txt")
    if [[ -f "$state" ]]; then pending_args+=(--previous "$state"); fi

    cd ../pipeline
    uv run python scripts/index_rag.py pending "${pending_args[@]}"
    cp "$work/pending.txt" "$state"
    CLOUDFLARE_API_TOKEN="$("../web/$wrangler" auth token --json | node -e '
        console.log(JSON.parse(require("node:fs").readFileSync(0, "utf8")).token)')" \
        uv run python scripts/index_rag.py update --index "$INDEX" --chunks "$1" --state "$state" --output "$work/state.txt"
    cp "$work/state.txt" "$state"
    cd ../web
}

# The indexer writes before it deletes, which could pass the free plan's limit, so the passages that go leave first.
index_laws() {
    if [[ -f "$state" ]]; then
        cut -d' ' -f1 "$state" > "$work/stored-ids.txt"
        grep -F -f "$work/stored-ids.txt" "$chunks" > "$work/kept-chunks.jsonl" || true
        if [[ -s "$work/kept-chunks.jsonl" ]]; then bring_in_line "$work/kept-chunks.jsonl"; fi
    fi
    bring_in_line "$chunks"
}

use_account() {
    CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-$(account_id)}"
    export CLOUDFLARE_ACCOUNT_ID
}

case "$command" in
build)
    build
    ;;
index)
    use_account
    build
    create_missing
    index_laws
    ;;
deploy)
    use_account
    build
    create_missing
    index_laws
    "$wrangler" deploy --env chat-test
    ;;
delete)
    "$wrangler" delete "$WORKER" --env chat-test
    "$wrangler" vectorize delete "$INDEX"
    rm -rf "$work"
    ;;
*)
    echo "unknown command: $command" >&2
    exit 1
    ;;
esac
