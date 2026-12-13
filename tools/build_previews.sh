#!/usr/bin/env bash
# Builds a static preview of every other branch (newest 15) into build/site/preview/<branch>/ and an index page.
# Previews have no Godot game build. Run after tools/build_site.sh, from a checkout with all branches fetched.
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"; DEST="$ROOT/build/site/preview"; mkdir -p "$DEST"
MAIN="${MAIN_BRANCH:-main}"
rows=""
for ref in $(git for-each-ref --sort=-committerdate --format='%(refname:short)' refs/remotes/origin | grep -v -e '/HEAD$' -e "^origin/$MAIN\$" -e '^origin$' | head -15); do
  br="${ref#origin/}"; slug="$(echo "$br" | sed 's/[^A-Za-z0-9._-]/-/g')"
  wt="$(mktemp -d)"
  if git worktree add -q --detach "$wt" "$ref" 2>/dev/null && [ -d "$wt/site" ]; then
    if OUT_DIR="$DEST/$slug" SRC_DIR="$wt" BUILD_BRANCH="$br" tools/build_site.sh >/dev/null 2>&1; then
      when="$(git log -1 --format=%cs "$ref")"
      rows="$rows<a class=\"card\" href=\"$slug/\"><h3>$br</h3><p>last commit $when</p></a>"
      echo "preview: $br -> preview/$slug/"
    else echo "preview failed: $br"; fi
  else echo "skipped (no site/ folder): $br"; fi
  git worktree remove --force "$wt" 2>/dev/null || true
done
cat > "$DEST/index.html" <<HTML
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Branch previews - super-engine</title><link rel="stylesheet" href="../css/site.css"></head>
<body data-root="../"><main><div class="wrap"><h1>Branch previews</h1>
<p class="sub">Static builds of the newest branches, rebuilt on every push. Merge to main to publish.</p>
<div class="grid">${rows:-<div class="empty">No other branches.</div>}</div></div></main>
<script type="module" src="../js/common.js"></script></body></html>
HTML
