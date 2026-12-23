# MBplayer for Windows

YouTube without ads, with SponsorBlock, local subscriptions (no Google login) and history.
Same backup format as the Android app: Settings → Import phone backup.

- UI: Kotlin + Compose Desktop, YouTube search/channels/feeds via NewPipeExtractor.
- Playback: bundled [mpv](https://mpv.io) + [yt-dlp](https://github.com/yt-dlp/yt-dlp) (+ deno). yt-dlp updates itself on app start.
- Built by `.github/workflows/mbplayer-windows.yml` → artifact `MBplayer-windows` (installer .exe, .msi, portable .zip).

Data lives in `%APPDATA%\MBplayer\library.json`. GPL-3.0.
