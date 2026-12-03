# Building the Android APK / AAB (Capacitor 9)

Needs: Node 20+, Java 21, Android SDK (platform 36, build-tools 36). Android Studio installs all of it.

1. `bash store/setup_android.sh` (creates the `android/` project with package `in.mergemania.app`)
2. Copy the launcher icons from `store/icons/` into `android/app/src/main/res/mipmap-*/` (ic_launcher.png, ic_launcher_round.png, ic_launcher_foreground.png at 108/162/216/324/432 px) and set `#2A0F45` as `ic_launcher_background`.
3. Test APK (debug-signed, installs directly on a phone): `cd android && ./gradlew assembleDebug` → `app/build/outputs/apk/debug/app-debug.apk`
4. Play Store: make an upload keystore, then `./gradlew bundleRelease` (or Android Studio ▸ Build ▸ Generate Signed Bundle) → `.aab`. Debug APKs cannot be uploaded to Play.
5. After editing anything in `www/`: `npx cap sync android` and rebuild.
