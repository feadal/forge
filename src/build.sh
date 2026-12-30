#!/bin/bash
# Builds ../index.html from index.template.html, style.css and the app scripts.
set -e
D="$(cd "$(dirname "$0")" && pwd)"
OUT="$D/../index.html"
TMP="$(mktemp)"
{
  echo '<script>'
  echo 'var FORGE=(function(){'
  grep -v '^if(typeof module' "$D/engine.js"
  grep -v '^if(typeof module' "$D/nutrition.js"
  echo 'return {generateProgram:generateProgram, generateNutrition:generateNutrition, MUSCLE_RU:MUSCLE_RU, splitOptionsFor:splitOptionsFor, exerciseAlternatives:exerciseAlternatives, exerciseById:exerciseById, foodCatalog:FOODS.map(f=>({id:f.id,ru:f.ru}))};'
  echo '})();'
  sed 's/^export const GUIDE_NAMES/const GUIDE_NAMES/' "$D/../worker/src/guide-names.js"
  cat "$D/guide-choice.js"
  cat "$D/ui.js"
  echo '</script>'
} > "$TMP"
python3 - "$D/index.template.html" "$D/style.css" "$TMP" "$OUT" <<'PY'
import sys, re, hashlib, base64, html
from pathlib import Path
tpl, css, js, out = sys.argv[1:5]
source = Path(css).parent
t = open(tpl, encoding="utf-8").read()
t = t.replace("<!--STYLE-->", "<style>\n" + (open(css, encoding="utf-8").read() + (source / "guides.css").read_text(encoding="utf-8")) + "</style>")
script = open(js, encoding="utf-8").read()
assert script.count("/* GUIDE_PLAYER */") == 1, "Missing or duplicate guide player marker"
assert t.count("<!--SCRIPT-->") == 1 and t.count("<!--CSP-->") == 1
t = t.replace("<!--SCRIPT-->", script.replace("/* GUIDE_PLAYER */", (source / "guide-player.js").read_text(encoding="utf-8")).rstrip("\n"))
blocks = re.findall(r"<script>(.*?)</script>", t, re.S)
assert len(blocks) == 3, "Unexpected inline script"
hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() + "'" for b in blocks)
policy = ("default-src 'none'; script-src " + hashes +
          "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; "
          "connect-src 'self' https://forge-ask.feadal.workers.dev https://forge-rest.feadal.workers.dev; "
          "worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'")
t = t.replace("<!--CSP-->", '<meta http-equiv="Content-Security-Policy" content="' + html.escape(policy, quote=True) + '">')
open(out, "w", encoding="utf-8").write(t)
PY
rm -f "$TMP"
echo "built: $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"
