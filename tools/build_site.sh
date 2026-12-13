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
  # Show the same build stamp (build-<branch>/<version>, tap for commit and time) over the game.
  python3 - "$OUT/game/index.html" <<'PY'
import sys
p = sys.argv[1]
html = open(p, encoding="utf-8").read()
stamp = """<script>
fetch("../data/build.json").then(r => r.json()).then(b => {
  const el = document.createElement("div"); let open = false;
  el.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:9999;background:#0f1115cc;color:#9aa3b2;border:1px solid #2a2f3a;border-radius:6px;padding:3px 8px;font:11px ui-monospace,Menlo,monospace;cursor:pointer;max-width:calc(100vw - 16px)";
  el.textContent = b.label;
  el.onclick = () => { open = !open; el.textContent = open ? b.label + " \\u00b7 " + b.sha + " \\u00b7 " + b.built : b.label; };
  document.body.appendChild(el);
}).catch(() => {});
</script>
"""
assert "</body>" in html
open(p, "w", encoding="utf-8").write(html.replace("</body>", stamp + "</body>", 1))
PY
fi
# Cache busting: mark our own scripts and styles with the build id, so a refresh after a deploy always
# fetches the new files instead of reusing copies the browser kept (GitHub Pages lets browsers keep files 10 min).
# Pages and scripts that reference each other all get the same id, so they stay consistent. Vendor and game are left alone.
BUST="$(git rev-parse --short HEAD 2>/dev/null || echo local)$(date +%s)"
find "$OUT" -type f \( -name '*.html' -o -name '*.js' \) -not -path "$OUT/vendor/*" -not -path "$OUT/game/*" -not -path "$OUT/files/*" \
  -exec perl -0pi -e 's#(["\x27])((?:\.{1,2}/)*(?:js|css)/[\w./-]+\.(?:js|css))\1#$1$2?v='"$BUST"'$1#g' {} \;
# Salt every script and page with the build id. GitHub Pages once kept empty copies of a few files from an
# interrupted deploy and kept serving them, because identical content maps to the same stored file.
# A unique line per build makes every deploy upload fresh copies.
SALT="$(git rev-parse --short HEAD 2>/dev/null || echo local)-$(date +%s)"
find "$OUT" -type f -name '*.js' -exec sh -c 'printf "\n// build %s\n" "$1" >> "$2"' _ "$SALT" {} \;
find "$OUT" -type f -name '*.html' -exec sh -c 'printf "\n<!-- build %s -->\n" "$1" >> "$2"' _ "$SALT" {} \;
EMPTY="$(find "$OUT" -type f -empty)"
[ -z "$EMPTY" ] || { echo "Empty files in the build:" >&2; echo "$EMPTY" >&2; exit 1; }
echo "Site built in $OUT"
