# CleanGram (test build)

A small, private, ad-free way to use Instagram on Android. CleanGram opens
**instagram.com** inside the app, you sign in with Instagram's normal login,
and the app hides ads and blocks trackers on your phone, the same way a
browser ad blocker works. No analytics, no ads, no marketing, one permission.

> CleanGram is an independent project. It is not made by, endorsed by or
> affiliated with Instagram or Meta. It contains no Instagram code or logos.

## Why it works this way (limitations)

Instander-style apps patch Instagram's official APK or call its private API.
Both break Instagram's terms and the project's rules (official access only,
no bypassing protections), so CleanGram does neither.

Instagram's official Graph API is for business/creator publishing and cannot
show a personal home feed, stories or DMs. The only official way to get the
full personal experience outside the Instagram app is instagram.com, so
CleanGram wraps the website in a native shell. Consequences:

- Features are whatever instagram.com offers on mobile (feed, stories, reels,
  profile, search, DMs, posting via the file picker).
- Ad hiding is best effort. It works by text labels ("Sponsored" in ~15
  languages); if Instagram changes its page markup some ads may slip through
  until the rules are updated in `core/.../FilterLists.kt`.
- Push notifications are not available (no Firebase, by design).


### 1.2.0
- Chat bubble (menu → Chat bubble): a floating button over other apps, like chat heads. Tap it to open your Instagram chats in a panel, tap again to fold it, long-press or Close to remove it, "Open in app" to continue in CleanGram.
- Off until you use it. It needs "Display over other apps" (SYSTEM_ALERT_WINDOW) and runs as a foreground service with a notification (FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE, POST_NOTIFICATIONS on Android 13+). Nothing runs in the background when the bubble is off.
- Limit: sending photos from inside the bubble isn't possible (Android's file picker needs a full screen); use "Open in app" for that.

### 1.1.0
- Send photos in chats: the photo picker now offers the camera and lets you pick several photos.
- Instagram's "Use the app" prompts are hidden, and the app identifies as Chrome for Android (the WebView "wv" marker is removed) so Instagram doesn't treat it as an embedded browser.
- Smoother scrolling (off-screen pre-raster, high renderer priority).

## Features

- Hides sponsored posts, optional "Suggested for you" and "get the app" banners
- Blocks known ad/tracker hosts; blocking Instagram's own usage logging is
  optional (off by default, as it can break some pages such as the profile grid)
- **Reload without filters** (menu): pauses all filtering for troubleshooting
- **Media player**: video speed (0.5-2x, menu or Settings), full screen for
  videos that request it, picture-in-picture from the menu. Video quality and
  resume position are controlled by Instagram's player and can't be changed
- Opens outside links in your browser with Instagram's click-tracking
  redirect (`l.instagram.com`) removed and `utm_*`/`fbclid`/`igshid` stripped
- **Network activity** screen: every request the page makes, allowed or blocked
- CleanGram button with the live "blocked" count sits right next to "For you"
  in the feed header (tap it for the menu). On pages without that header a
  compact app bar appears instead. The page talks to the app only through a
  message channel restricted to instagram.com
- Material 3 design: bottom-sheet menu, card-style settings, true-black dark mode that blends with Instagram's
  dark theme, and a branded splash screen (Android 12+)
- Light/AMOLED/auto theme, 5 accent colors, text size (80-140%), compact
  layout, pinch-to-zoom photos, switches to hide the Reels and Explore tabs
- Settings stored only on the device
- **Ghost mode** (off by default): watch stories without this phone sending
  Instagram the "seen" signal. Blocked signals show in Network activity.
  Limitation: DM read receipts and typing indicators use Instagram's live
  connection and can't be filtered safely, so use Instagram's own settings
  for those
- **Enhanced Settings** (swipe down to close): Downloads (folder name,
  download history with open/share/delete), Filtering, Privacy, Appearance,
  Your data, Storage (cache and saved-media size, clear cache), Advanced
  (copy diagnostics), About. Profile pictures can be saved from profile pages
  at the size the website provides; carousel posts save the slide on screen
- "Sign out and clear site data" button
- **Check for updates** in the menu: reads CleanGram's public listing on
  mrbali83.eu/store and, if newer, downloads and installs it in the app.
  Android asks once to allow CleanGram to install apps; on Android 12+
  later updates usually install without another prompt
- **Save photo/video**: a save button appears on stories, reels and posts
  (also in the menu). Saves to Downloads/CleanGram. Only media you can
  already see is saved. Streamed reels (separate video and audio tracks)
  are saved by downloading the full tracks the player already used and
  joining them on the phone with Android's MediaMuxer. Content belongs to its creators, so keep it for personal use

## Install the test APK (Android 8.0+)

1. On your phone open the latest build:
   https://github.com/MrBali83/MrBali83/releases/tag/cleangram-debug
2. Tap **CleanGram-debug.apk** to download it.
3. Open the download. If asked, allow "Install unknown apps" for your browser
   or file manager (Settings > Apps > Special access > Install unknown apps).
4. Tap **Install**, then open **CleanGram Debug** and sign in.

Updates from later builds install over the old one (same test signing key).
To uninstall: long-press the icon > App info > Uninstall.

Optional check: compare the file's SHA-256 with `CleanGram-debug.apk.sha256`
on the release page.

## Project layout

```
cleangram/
├── core/   Pure Kotlin, no Android. Filter rules, URL cleaning,
│           element-hiding script, network log. Fully unit tested.
└── app/    Android shell: WebView screen, settings, network log, theming.
    ├── web/CleanWebViewClient.kt   request blocking + link policy
    ├── ui/                         MainActivity, SettingsActivity, NetworkLogActivity
    └── data/SettingsStore.kt       local SharedPreferences
```

The `debug` build type is the test build: id `io.github.mrbali83.cleangram.debug`,
Logcat debug logging (`adb logcat -s CleanGram`), and WebView remote debugging
via `chrome://inspect`. The `release` build logs nothing and is minified.

## Build it yourself

Requirements: JDK 17, Android SDK (compileSdk 36). Open `cleangram/` in
Android Studio, or:

```
cd cleangram
./gradlew test assembleDebug      # APK: app/build/outputs/apk/debug/app-debug.apk
```

GitHub Actions (`.github/workflows/cleangram.yml`) runs the unit tests, lint
and the debug build on every push and publishes the APK to the
`cleangram-debug` release.

## Dependency audit

| Dependency | Version | Why | Licence |
|---|---|---|---|
| androidx.core:core-ktx | 1.17.0 | Kotlin helpers, window insets | Apache 2.0 |
| androidx.appcompat:appcompat | 1.7.1 | Activities, day/night theme switching | Apache 2.0 |
| androidx.webkit:webkit | 1.14.0 | Document-start scripts, dark mode for WebView | Apache 2.0 |
| com.google.android.material:material | 1.13.0 | Material 3 components | Apache 2.0 |
| junit:junit (tests only) | 4.13.2 | Unit tests | EPL 1.0 |

Build plugins: Android Gradle Plugin 8.13.0, Kotlin 2.2.20. That's all.
No analytics, crash reporting, advertising, Firebase, Play Services or
networking libraries. The Google Play dependency-metadata block is disabled
(`dependenciesInfo`).

## Permission and privacy audit

| Item | Setting |
|---|---|
| Permissions | `INTERNET`; `REQUEST_INSTALL_PACKAGES` (used only when you tap Update now; Android asks you to allow it); `WRITE_EXTERNAL_STORAGE` on Android 8-9 only, for saving media. Checked on every CI build with `aapt dump permissions`. The APK also lists `<app id>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, an internal signature-level permission AndroidX adds so only CleanGram itself can send broadcasts to its own receivers. It grants nothing and is never shown to you |
| Cleartext HTTP | Disabled (`network_security_config.xml`) |
| Backups | Disabled; settings and cookies are excluded from cloud backup and device transfer |
| WebView usage metrics | Opted out (`MetricsOptOut`) |
| Third-party cookies | Rejected |
| File access from web | Disabled; uploads only through the system file picker you open |
| Data CleanGram collects | None. Settings stay on the device; the network log lives in memory and clears when the app closes |
| Network traffic | Only what instagram.com itself loads (minus blocked ads/trackers), plus one read of the mrbali83.eu store listing when you tap "Check for updates" |

Kept on purpose: Android WebView's **Safe Browsing** stays enabled, because
it is a security protection (it checks hashed URLs against Google's
malicious-site list).

`app/debug.keystore` is a throwaway test signing key with the public default
password `android`. It only exists so test builds update in place. Never sign
a release with it.

## Automated tests

`core` unit tests (JUnit 4): request filter (ad hosts, telemetry, lookalike
domains, settings toggles, malformed URLs), link policy (in-app vs external,
redirect unwrapping, `javascript:` refusal, tracking-parameter stripping),
element-hiding script (labels, escaping, balance) and the network log.
Results are attached to each CI run and summarised on the run page.

Performance: the ad-hiding script now scans only newly added posts. In a
synthetic feed benchmark (500 posts, 200 added while scrolling) script time
dropped from 174 ms to 53 ms. Stability: WebView renderer crashes are
recovered instead of crashing the app, video/timers pause in the
background, and the test build enables StrictMode logging. CI also builds
the minified release variant.

Previous result: **20 run, 0 failed** (local and CI), `lintDebug` passed,
debug APK 6.5 MB.
