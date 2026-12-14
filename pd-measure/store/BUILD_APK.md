# Building the Android app (Capacitor 8)

Needs Node 20+, Java 21 and the Android SDK (platform 36, build-tools 36) — Android Studio installs them.

```bash
cd pd-measure
npm install
npm run apk        # debug APK  → android/app/build/outputs/apk/debug/app-debug.apk
```

## Release for Google Play
1. Keep your upload key safe (`pd-measure-upload.jks`). Create `android/keystore.properties` (never commit it):
   ```
   storeFile=/full/path/pd-measure-upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
2. `npm run release` → `android/app/build/outputs/bundle/release/app-release.aab` (upload this to Play) and a signed `apk/release/app-release.apk`.
3. Before each new upload raise `versionCode` (and `versionName`) in `android/app/build.gradle`.

After any change to the web files (`index.html`, `app.js`, `pd-math.js`) run `npm run release` again — it copies them into `www/` and syncs Android.

Play Console: enrol in **Play App Signing** (default); Google keeps the app-signing key, you keep only the upload key. If the upload key is ever lost, Play support can reset it.
