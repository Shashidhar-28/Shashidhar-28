#!/bin/bash
# Run on a computer with Node.js + Android Studio installed (inside the 2048 folder).
# Package id must be unique on Google Play and can NEVER be changed after publishing - edit it first if you want another.
set -e
cd "$(dirname "$0")/.."
npm init -y >/dev/null
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Merge Mania" in.mergemania.app --web-dir=www
npx cap add android
npx cap sync
echo "Now: npx cap open android  ->  Build > Generate Signed Bundle / APK > Android App Bundle (.aab)"
echo "Remember: keep your upload keystore file + password safe (backup!). Losing it blocks future updates."
