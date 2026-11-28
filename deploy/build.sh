#!/bin/sh
set -eu
sha=$1
case "$sha" in *[!0-9a-f]*) exit 1;; esac
[ "${#sha}" -eq 40 ]
git merge-base --is-ancestor "$sha" HEAD
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
git -c core.autocrlf=false archive "$sha" | tar -x -C "$temp"
# Compile with the selected commit's lockfile, including when promoting an older SHA.
if [ -f "$temp/deploy/compile-client.cjs" ]; then
  (cd "$temp" && npm ci --ignore-scripts --no-audit --no-fund)
fi
mkdir -p dist
python3 deploy/release.py build "$sha" "$temp" dist/quiz.tar.gz
python3 deploy/release.py extract "$sha" dist/quiz.tar.gz dist/site
sha256sum dist/quiz.tar.gz
