#!/bin/bash
# Builds the single-file offline version: MergeGame-standalone.html
cd "$(dirname "$0")/www" || exit 1
FILES="i18n.js core3d.js specs3d.js models3d.js photos_orig.js photos_food.js photos_animals.js photos_fruits.js photos_gems.js photos_shoes.js photos_lux.js photos_misc.js photos_dance.js logic.js game.js"
MAIN=$(python3 -c "import re;s=open('index.html').read();print(re.search(r'<main.*?</main>',s,re.S).group(0))")
JS=$(for f in $FILES; do cat $f; echo; done)
{ echo '<!doctype html><html><head><meta charset="utf-8"><title>Merge Mania</title><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><style>'; cat style.css; echo '</style></head><body>'; echo "$MAIN"; echo '<script>'; cat lib/three.min.js; echo '</script><script>'; echo "$JS"; echo '</script></body></html>'; } > ../MergeGame-standalone.html
echo "Built MergeGame-standalone.html"
