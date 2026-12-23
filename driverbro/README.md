# DriverBro
One-finger desert driving game (three.js) wrapped in a small Android WebView app.

- `npm i && node build.mjs` makes `dist/index.html` (single file, offline).
- `android/build.sh out.apk` makes the signed APK. Needs Android build-tools 35 and platform 35 (`SDK`) and the signing key (`KEYS`, kept outside git).
- For an update raise versionCode/versionName in `android/AndroidManifest.xml` (the game reads both), and sign with the same key.
- `src/engine/` is the reusable engine, with its own README. `sample/` is a second small game on it: `node build.mjs sample`.
- How each car drives and sounds: `src/setup.js`.
- Tuning: `KM_SCALE` at the top of `src/main.js`; unlock rules in `src/garage.js`.
- Tests: run each file in `test/` with node: d (unlocks, soak), f (first launch, touch), w (damage, repair, pull-down), u (update), g (diagnostics), x (screenshots). nan compares with a saved old build and skips it if missing.
