# Floor Rally

AR monster truck race for Android Chrome. No build step: serve this folder over HTTPS.

- `scan.js` floor map from the scan, and fitting a loop into it
- `world.js` sand, ramps, crates, scenery and the height map
- `truck.js` truck model, physics, rivals
- `fx.js` dust, tyre marks, sound
- `version.js` version, build date and update check
- `main.js` screens, AR session, controls, race rules

Without AR, the game runs in a practice room.

## Android app

`android/` wraps the hosted game in Chrome, which provides the camera AR. Build it with
`FLOOR_RALLY_SIGNING=/path/to/signing.properties gradle :app:assembleRelease`.
The signing key is not in this repository. For a release, raise the version in `version.js`,
and in `android/app/build.gradle` when the app itself changes.
