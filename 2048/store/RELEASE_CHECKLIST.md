# Release checklist

1. [ ] Google Play Developer account (one-time USD 25) + identity verification. New *personal* accounts must run a **closed test with 12+ testers for 14 days** before production.
2. [ ] Host `PRIVACY_POLICY.html` at a public URL (GitHub Pages is free); fill in your contact e-mail.
3. [ ] Run `store/setup_android.sh` on your computer, open Android Studio, set app icon, versionCode/versionName.
4. [ ] Create upload keystore; back it up (file + passwords) in 2 places. Enable Play App Signing.
5. [ ] Build signed `.aab`, upload to *Internal testing* first, install from Play on your phone, play every pack/set.
6. [ ] Store listing: text from `LISTING.md`, icon, feature graphic, screenshots (phone + 7"/10" tablet).
7. [ ] Content rating questionnaire, target audience, ads declaration, Data safety form.
8. [ ] (Optional, income) AdMob: add `@capacitor-community/admob`, use *test ad ids* while developing, small banner/interstitial between games only; then update privacy policy + Data safety.
9. [ ] Closed test (12 testers, 14 days) → apply for production → staged rollout 20% → 100%.
10. [ ] After launch: watch crash reports (Play Console ▸ Android vitals) and reviews.
