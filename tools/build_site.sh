#!/usr/bin/env bash
# Assembles the whole site into build/site: static pages, assets, docs and (if Godot is installed) the web game.
# Usage: tools/build_site.sh [--with-game | --use-built-game]
#   --with-game       export the game with Godot, then include it
#   --use-built-game  include an already exported game from build/web (used by CI after its cache step)
set -euo pipefail
cd "$(dirname "$0")/.."
TOOLS="$PWD/tools"
SRC="${SRC_DIR:-$PWD}"   # the checkout whose content is published (a branch worktree for previews)
OUT="${OUT_DIR:-build/site}"
rm -rf "$OUT" && mkdir -p "$OUT"
cp -r "$SRC/site/." "$OUT/"
mkdir -p "$OUT/files"; [ -d "$SRC/assets" ] && cp -r "$SRC/assets/." "$OUT/files/" || true
mkdir -p "$OUT/data/docs"
cp "$SRC"/docs/*.md "$OUT/data/docs/" 2>/dev/null || true
cp "$SRC"/docs/*.json "$OUT/data/" 2>/dev/null || true
python3 "$TOOLS/build_manifests.py" "$OUT" "$SRC"
# Build stamp shown in the corner of every page: build-<branch>/<VERSION> plus commit and time.
BRANCH="${BUILD_BRANCH:-${GITHUB_REF_NAME:-$(git -C "$SRC" rev-parse --abbrev-ref HEAD 2>/dev/null || echo local)}}"
VER="$(tr -d '[:space:]' < "$SRC/VERSION" 2>/dev/null || true)"; VER="${VER:-expt-0-0-0}"
SHA="$(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || echo unknown)"
python3 - "$OUT/data/build.json" "$BRANCH" "$VER" "$SHA" <<'PY'
import json, sys, datetime
out, branch, ver, sha = sys.argv[1:5]
json.dump({"label": f"build-{branch.replace('/', '-')}/{ver}", "branch": branch, "version": ver, "sha": sha,
           "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}, open(out, "w"))
PY
if [ "${1:-}" = "--with-game" ]; then
  mkdir -p build/web
  godot --headless --path game --import >/dev/null 2>&1 || true
  godot --headless --path game --export-release Web
fi
if [ "${1:-}" = "--with-game" ] || [ "${1:-}" = "--use-built-game" ]; then
  [ -f build/web/index.html ] || { echo "No exported game in build/web" >&2; exit 1; }
  mkdir -p "$OUT/game" && cp -r build/web/. "$OUT/game/"
fi
echo "Site built in $OUT"
