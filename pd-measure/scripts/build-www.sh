#!/bin/bash
# Copies the web app into www/ for the Android build (the .task model is used; its JS copy is not needed).
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/models www/vendor/wasm www/img
cp index.html app.js pd-math.js manifest.webmanifest sw.js www/
cp vendor/vision_bundle.mjs www/vendor/
cp vendor/wasm/*.js vendor/wasm/*.wasm www/vendor/wasm/
cp models/face_landmarker.task www/models/
cp img/*.png img/*.jpg www/img/
cp -r fonts www/fonts
# app build is fully offline: use the bundled fonts instead of Google Fonts
python3 - <<'PY'
import re
p='www/index.html'; s=open(p).read()
s=re.sub(r'<link rel="preconnect"[^>]*>\n?','',s)
s=re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>','<link rel="stylesheet" href="fonts/fonts.css">',s)
open(p,'w').write(s)
PY
echo "www/ ready"
