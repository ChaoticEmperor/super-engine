#!/usr/bin/env bash
# Assembles the whole site into build/site: static pages, assets, docs and (if Godot is installed) the web game.
# Usage: tools/build_site.sh [--with-game]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=build/site
rm -rf "$OUT" && mkdir -p "$OUT"
cp -r site/. "$OUT/"
cp -r assets "$OUT/files"
mkdir -p "$OUT/data/docs"
cp docs/*.md "$OUT/data/docs/"
cp docs/*.json "$OUT/data/" 2>/dev/null || true
python3 tools/build_manifests.py "$OUT"
if [ "${1:-}" = "--with-game" ]; then
  mkdir -p build/web
  godot --headless --path game --import >/dev/null 2>&1 || true
  godot --headless --path game --export-release Web
  mkdir -p "$OUT/game" && cp -r build/web/. "$OUT/game/"
fi
echo "Site built in $OUT"
