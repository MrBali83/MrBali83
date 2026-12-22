# DriverBro
One-finger desert driving game (three.js) wrapped in a small Android WebView app.

- `npm i && node build.mjs` makes `dist/index.html` (single file, offline).
- `android/build.sh out.apk` makes the signed APK. Needs Android build-tools 35 and platform 35 (`SDK`) and the signing key (`KEYS`, kept outside git).
- For an update raise `VERSION` in `src/main.js` and versionCode/versionName in `android/AndroidManifest.xml`, and sign with the same key.
- Tuning: `KM_SCALE`, `NEED_FIRST`, `NEED_EACH` at the top of `src/main.js`.
- Tests: `node test/d.js` (unlocks, back key, soak), `node test/f.js` (first launch, touch, landscape).
