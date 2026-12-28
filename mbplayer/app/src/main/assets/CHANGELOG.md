# MBplayer changelog
<!-- Newest first. The build publishes the top section to the MBS APK store description. -->

## 17.1
- Settings → Display & buttons → "📺 Play on TV button" switch: hide or show the TV button under the video (on by default).

## 17.0
- 📺 Play on TV (button next to Share in the player): Chromecast / Google TV / Android TV, smart TVs on your Wi-Fi (Samsung, LG, Sony, Philips… via DLNA), or screen mirroring (Smart View / Cast screen) in full quality. The phone pauses while the TV plays; the same button stops it.
- Smoother tabs: Home and Subs show their last list instantly and refresh quietly in the background instead of showing a spinner and an empty screen. Each tab keeps its scroll position when you switch back.

## 16.9
- Faster app: the store now gets the optimised "release" build instead of the slower debug build. Same signing key, so it updates over your current MBplayer and Google sign-in keeps working.
- Videos start loading the moment you tap them, before the player opens. Videos looked up in the last hour (watched, or ⏮/⏭ ready) reopen without waiting for YouTube, anywhere in the app.

## 16.8
- Videos blocked by a copyright claim now say so ("Blocked by a copyright claim") instead of opening YouTube's player with an empty page. OK takes you back to the video before.
- The same for country-blocked videos: OK takes you back instead of leaving an empty page.
- The problem report now records each update: which version it came from, whether Android asked to confirm, and who Android has on record as MBplayer's installer, so the cause of any question can be found.

## 16.7
- Updating never shows an extra MBplayer question: after you press Update (or Check for updates) you only see the percentage. If Android's silent install can't start, Android's own install screen opens directly instead of the old "Update downloaded / Install" dialog.

## 16.6
- ⏮ / ⏭ work like a browser: after going back, ⏭ returns to the same videos in the same order. A new random video is only picked when there is nothing ahead, and it stays the same once picked.
- Instant switching: while a video plays, the next and previous videos are already looked up in the background (one at a time), and looked-up videos are kept for an hour, so going back and forth starts without waiting for YouTube.
- No more "Next video…" / "Previous video" text.

## 16.5
- Videos blocked in your country now say so plainly ("Not available in your country") with OK and an optional web player, instead of retrying and offering Try again. The report counts them separately from real failures.
- A video that fails to open is no longer also logged as a "Slow start".
- The report no longer fills with "Sound check" lines for notification and navigation sounds; only voice messages and calls are noted.

## 16.4
- ⏮ now goes back to the video you watched before (step by step through the last 50). At the first video it jumps to the start. Works in the player, the notification and the lock screen.
- Updates: "Check for updates" now downloads straight away showing only a percentage, installs without the "Update downloaded / Install" question, and opens MBplayer again by itself. Android may still ask once to confirm the very first time; after that it updates silently.

## 16.3
- Other apps' sounds: only voice messages (WhatsApp) and calls pause the video now. Music, fitness apps (coach voice, beeps) and other media no longer stop MBplayer.
- Pressing play yourself (notification, lock screen, headphones) during a voice message works again and is no longer ignored; the video then keeps playing.
- The report shows which sound caused each pause.

## 16.2
- Slow starts: if a video is still loading after 8 s, MBplayer now fetches fresh stream links and tries again on a new connection (once), instead of waiting. The report notes it with the measured speed.

## 16.1
- Problem report: a video that is still not playing after 15 s is now recorded ("Slow start", with what the player was doing and whether it was a live stream or premiere), and counted as "Stuck over 15 s". Before, such videos left no trace.
- The report no longer fills up with "Sound check" lines when only MBplayer is playing; they appear only when another app's sound is involved.

## 16.0
- Reels faster: the reel after next is now buffered too (4 players: back, current, next, after next), and video details are looked up 4 reels ahead instead of 3 (still one at a time, so YouTube doesn't block). Quick double swipes start without waiting.

## 15.9
- Reels: Shorts that YouTube refuses to other apps ("This video is not available", e.g. made for kids) are now skipped quietly and taken out of the feed ahead, instead of stopping Reels after 3 in a row. The report counts them as "Reels skipped".

## 15.8
- Gestures: swiping up to leave the app (Home) now sends the video straight to the background, playing on in the notification, without a floating window. Pulling the video down in the player opens the floating window as before. Tabs and search in the player still shrink it into the window.

## 15.7
- Channel links (youtube.com/@name, /channel/, /c/, /user/, also m.youtube.com) now open MBplayer's channel page, from WhatsApp, the browser or Share. Subscribe there uses the channel's real name.

## 15.6
- Audio language: videos with several spoken languages (dubbed tracks) can now switch language in the player's ⚙ menu → Audio language, next to Subtitles. Your choice is remembered for other videos that offer it; picking "(original)" goes back to each video's own language. Downloads use the chosen language too.

## 15.5
- WhatsApp voice messages: found the real cause in your 15.4 report. MBplayer paused, but its own "has the other app finished?" check counted its own sound too, so it thought WhatsApp was done right away and restarted the video. Fixed: the check starts after the pause, and the video only continues once the other app has been quiet for 1.5 s.

## 15.4
- WhatsApp voice messages: your 15.3 report showed an outside "play" command (speaker or system) restarting the video every time WhatsApp began, which stopped WhatsApp. While MBplayer has stepped aside for another app, outside play commands are now ignored. The play button inside MBplayer still works.

## 15.3
- WhatsApp voice messages: MBplayer now goes silent and hands the sound over to the other app the moment it starts, then pauses. When the message ends, the video takes the sound back and continues.
- Removed the 15.2 block on play commands (your own taps were being counted as automatic plays).

## 15.2
- Fix: while a WhatsApp voice message plays, the video kept restarting every second (a "play" sent by the Bluetooth speaker / system), which held WhatsApp silent. Those automatic play commands are now ignored until the other app is done. The play button inside MBplayer still works.

## 15.1
- WhatsApp voice messages are now recognised (Android reports them as "unknown" sound), so MBplayer pauses the moment one starts and continues after it ends.

## 15.0
- Problem report now also notes what Android says is playing ("Sound check") while a video is open, to track down the WhatsApp voice message issue.

## 14.9
- WhatsApp voice messages play immediately again: MBplayer no longer competes for the sound, it simply pauses as soon as another app plays and continues when it's done.

## 14.8
- Fix: a WhatsApp voice message (or any short sound from another app) no longer plays on top of the video. MBplayer pauses while it plays and continues right after.

## 14.7
- Stats now split the start time: how long YouTube takes to answer vs. how long the video takes to load. "Since" date fixed.
- Faster recovery when YouTube refuses a stream (403): fresh links on the first refusal, quicker first retries, and twice as many quiet retries before reloading.

## 14.6
- Fix: video could pause when shrinking to the floating window. If it was playing, it now keeps playing.
- Pauses you didn't ask for (another app took the sound, headphones out…) are written to the problem report with the reason.

## 14.5
- Fix: ⏭ on the lock screen / notification could close the player when the next video was an upright one (it tried to open Reels in the background). Automatic next videos now always stay in the player.
- App crashes are now saved to the problem report (Error monitoring & stats), with a crash count.

## 14.4
- While a video plays: slimmer search bar and tabs above it, so the video sits higher and more videos show below. Tap the search bar and it smoothly grows to full size.

## 14.3
- Settings → Settings categories → 🩺 Error monitoring & stats: copy a ready-made report (device, network, stats, last problems), run a connection test, view usage stats (videos opened/started, average start time, loading waits, errors, auto-recoveries, YouTube limits), problem list, on/off switches for recording problems and counting stats, and Clear. Everything stays on the phone.
- "Couldn't play" box now has a Copy report button.

## 14.2
- New: Settings → Settings categories → 🩺 Problem report & connection test. Shows the last 40 playback/loading problems in plain words, with time and video, plus a one-tap test (internet, YouTube, video info). Report can be shared.
- Error messages now say why (no internet, YouTube limiting, refused stream…) instead of a code.

## 14.1
- Videos start sooner: the stream is prepared in the background and starts before the title, list and thumbnails are drawn.
- Playback starts with 1 s of video ready (was 2 s).
- Jumping to a random minute is quicker: it lands on the nearest chunk start (within 2 s) instead of decoding up to the exact frame.

## 14.0
- Fix: upload date was written twice ("30 Sept 2026 · 30 Sept 2026, 18:05"). Older videos now show the date once, with the time.
- New look: rounded video cards, bolder titles, round Subscribe pill, bigger ⊘ ↗ buttons (easier to tap).
- Faster lists: only changed cards redraw when more videos load or one is hidden; refreshes keep the thumbnails.
- Thumbnails use half the memory and stay cached on the phone between app starts (150 MB).
- Images, video info and Google sync share one internet connection pool.

## 13.5
- Settings main page: Backup removed (it's inside Settings categories).
- ⚙ in the player opens Settings over the video; the video keeps playing full size.

## 13.4
- Video cards: channel · length · date now has its own line, buttons sit below (no more ".." on 2-column grids).
- Settings: all on/off switches merged into one "Display & buttons" menu.
- All skip options (sponsors, marketing, reminders, intros, outros) merged into one "Skip sponsors & marketing" menu.

## 13.3
- New switch in Like / Dislike / Share: hide the ⊘ "Don't show content like this" button.

## 13.2
- Settings: pulling down a submenu (or pressing Back) returns to the previous menu.

## 13.1
- Upright (portrait) videos of any length now open as Reels, not only Shorts under 3 minutes.

## 13.0
- New Settings: header "Settings [V13.0] by: MrBali83.eu" (each part tappable), Settings categories with on/off switches, and one Backup / Import / Export / Offline menu with Google Online Backup inside.
- Video Information: upload date & time and view count under the video and on previews (on/off).
- 👍 Like (saves to Liked videos) and 👎 Dislike (hides the video from suggestions) with counts, plus Share on/off.
- SponsorBlock and Marketing filtering switches: sponsors, self-promotion, like/subscribe reminders, intros, outros.
- Reels / Shorts: upright short videos open as Reels automatically; normal videos play normally (on/off).

## 12.0
- Pinch video lists like a gallery: pinch in for smaller previews (more per row), pinch out for bigger ones. Your choice is remembered.

## 11.9
- Pinch with two fingers to zoom the video (up to 4x), drag to look around, double-tap to zoom back out.

## 11.8
- Google sync and backup files now include where you stopped in each video, so you can continue on another device.

## 11.7
- Google sync and backup files now include your Not interested list.

## 11.6
- Google sync (Settings → ☁): subscriptions, history and playlists sync between your devices through a hidden MBplayer folder on your Google Drive. No YouTube account data.
- Export and Import are now one "Backup file" menu item.

## 11.5
- Quality menu shows your internet speed and a dot for each quality: green = smooth, yellow = may buffer, red = too slow.

## 11.4
- Tablets: the floating window now shows the whole video at any size (before it only fitted after enlarging it).

## 11.3
- Continue watching: videos you open again (from History or anywhere) start where you stopped. Finished videos start over.

## 11.2
- Search bar is now a fully rounded pill.
- Pull down to close menus, Settings, What's new and the update offer (now rounded sheets).

## 11.1
- Cleaner search bar: rounded corners with a thin outline that brightens while you type.

## 11.0
- Stronger fix for the stop at 0:59: quiet retries last longer and fresh stream links are fetched again when the failing stream has none.

## 10.9
- Fixed the stop at 0:59: YouTube's links stop working after the first minute; fresh links are now fetched quietly in the background and playback carries on

## 10.8
- Seamless quality that follows the screen: full quality in the app, up to 480p in the floating window, lowest in the background. Changes happen piece by piece while playing, so the sound never stops, and the video is there right away when you come back (sharp again within seconds)

## 10.7
- Fixed the short stop about a minute into a video: when quality goes up, the already-buffered part is kept instead of being reloaded

## 10.6
- Music in the background uses much less data: video is switched off a moment after you leave the app (the floating window still shows video)
- Short network hiccups are retried quietly while the buffer keeps playing, instead of stopping to reload

## 10.5
- Tablets: the app opens full screen (status and navigation bars hidden; swipe from the edge to show them)
- Home, Reels, Subs and the other tabs above a playing video work reliably: the list opens first, then the video shrinks into the floating window like with the Home button

## 10.4
- Under the video: ⊘ Not interested is now first on the left, then ＋, ↗ and Subscribe

## 10.3
- Turned tablets: the video sits smaller on the left, with more videos to scroll in a column on the right

## 10.2
- Most popular on channel pages now goes through the channel's whole upload list (up to 1,000 videos), so old hits show at the top

## 10.1
- Tabs and search above a playing video now always open the list (retries if the phone drops it while the video shrinks)

## 10.0
- Channel pages: choose Most recent or Most popular videos

## 9.9
- Notification controls are now ✕ ⏯ ⏭, and ⏭ plays the next video
- When a live stream ends, the next video starts instead of the player closing
- Double-tap the middle of the video for full screen (left/right still skip 15 s)
- Searching while a video plays now always opens the results
- Search suggestions as you type
- Tablets: smaller video when docked, so more of the list shows underneath
- ⬆ in the floating window keeps the player ready, so ⏭ in the notification works

## 9.8
- ✕ on the floating window now really closes the player (also on Samsung phones)
- Tapping the notification opens the player instantly: the video keeps playing without reloading

## 9.7
- New floating window buttons: ⬆ keeps playing in the notification only, ⏯ play/pause, ⏭ next video (now works)
- Bigger button icons in the floating window
- ✕ on the floating window closes the player
- Tapping the notification reopens the video that is playing

## 9.6
- Seamless minimize: the sound no longer pauses when the video shrinks to the floating window
- Closing the floating window with ✕ keeps the music playing in the notification without a gap (✕ in the notification stops it)

## 9.5
- Tablets: videos show in a grid (2 columns upright, 3 turned) with sharper, bigger previews
- Previews keep their 16:9 shape while loading, so lists no longer jump when scrolling
- Turning the phone or tablet keeps your list, scroll position and Reels instead of reloading
- Stability fix for YouTube's player screen

## 9.4
- Videos in YouTube's own player now look like the rest of MBplayer: title, channel, ＋ ⊘ ↗ and Subscribe under the video, and an endless list of more videos to scroll

## 9.3
- Videos played in YouTube's own player (like "made for kids" ones) now show up in History
- Clear messages when YouTube's player can't play a video (removed, private, or blocked by the owner)

## 9.2
- "Made for kids" and other videos YouTube keeps for its own player now open automatically in YouTube's player, laid out like MBplayer: search and tabs on top, video below, full screen when you turn the phone

## 9.1
- Clear explanation when YouTube refuses a video to other apps (often "made for kids" videos), with the Web player option

## 9.0
- Cleaner buttons: ＋ ⊘ ↗ in small boxes, compact Subscribe, channel name stays on one line
- Download moved into the ＋ menu (the ⬇ box only appears while a download runs, showing %)

## 8.9
- Videos no longer jump to the web player on their own: MBplayer retries natively first, then asks you (Try again / Web player / Close) and shows why

## 8.8
- Fix for "YouTube temporarily blocked anonymous watch access": the app now asks YouTube much more gently (one lookup at a time) and pauses background loading for a few minutes if YouTube starts limiting
- When YouTube limits a video, it opens in the web player instead of failing
- Reels no longer race through failing videos

## 8.7
- Shorts links open in Reels (shared from WhatsApp etc., pasted in search, or tapped in a list), then keep swiping for more
- Pasted links with stray spaces still work

## 8.6
- Reels start faster: each reel can begin at a smaller quality and step up to 720p as it loads
- Reels look up the next 5 in advance (was 3)

## 8.5
- ⊘ Not interested and ↗ Share on every video card in the lists (Home, Subs, search, under the player)

## 8.4
- ⊘ Not interested button next to Share (player and Reels): hides the video and that channel from suggestions, then moves on
- Long-press a video on Home = not interested
- Channels you follow are never hidden

## 8.3
- ↗ Share button next to Subscribe (player and Reels): send the video link to friends
- Reels show the whole Short (no more cut-off sides on tall phones)

## 8.2
- Bigger tab bar (about 15%), still fits small phones
- Search bar and tabs stay on top while a video plays upright; tapping one shrinks the video to the floating window and opens it

## 8.1
- Reels: the reel on screen always loads first; the next and previous ones only use spare bandwidth (faster start)
- Reels: portrait cover picture while a reel starts (no more zoomed landscape thumbnail)
- Reels: fixed the cover sometimes hiding too early or staying on the wrong reel

## 8.0
- Paste a YouTube link into search to open it directly: videos, Shorts, live streams, channels (@name) and playlists

## 7.9
- Reels are sharp: vertical Shorts now play at real 720p (they were picked at about 400x720 before)
- Sharper cover picture while a reel starts, and it hides as soon as the video is ready

## 7.8
- Settings → What's new: read the changes in every version

## 7.7
- Subscribe button now agrees everywhere (player, list below, Reels, channel page), even when YouTube gives a channel two kinds of links
- Subscribing from a card under the player updates the player's button right away

## 7.6
- Reels play real Shorts only: regular videos are filtered out and any landscape video is skipped

## 7.5
- Reels: hold for 2x speed, with the round indicator under your finger

## 7.4
- Live streams play (youtube.com/live/… links), with web-player fallback if a stream won't load

## 7.3
- Snappier tab swipes with a quick slide; Subs loads in the background so it opens instantly
- Reels open instantly (feed is prepared ahead and kept between visits)
- Reels show the cover picture the moment you swipe, start faster and prefetch 3 ahead

## 7.2
- Swipe sideways to switch tabs: Home ↔ Reels ↔ Subs ↔ History

## 7.1
- Reels: swipe right to go back to Home

## 7.0
- ✕ Close button in the playback notification
- Endless list of videos under the player: more load as you scroll
- Reels: swiping back is instant (the last reel stays ready)

## 6.9
- Reels never run out: more keep loading as you swipe (your channels, new creators and popular, shuffled)
- Skip and 2x indicator now shows right under your finger in a round bubble

## 6.8
- Video stays docked at the top; scroll more videos below and tap one to play it there
- Subscribe / Subscribed now matches on every card of the same channel

## 6.7
- Reels are properly mixed: random order, your channels and new creators together, at most 3 per creator and never the same creator back to back
- Player controls stay hidden while a video loads; tap to show them. They hide after 1 s, the title 1 s later
- Reels pause for phone calls; loading spinner only shows while a reel is really loading

## 6.6
- Reels are full screen, edge to edge (no black bars, no status bar)
- Title and Subscribe stay hidden while a reel plays; tap to pause and they appear
- Snappier swiping: the reel follows your finger and snaps to the next one; taps react instantly
- Player controls hide after 1.5 s; title and Subscribe follow 1 s later

## 6.5
- Play/pause controls hide faster (2.5 s instead of 5 s); the title bar follows 1 s later
- Reels: title and Subscribe slide away quickly and come back when you pause

## 6.4
- Cleaner Reels: title and Subscribe slide away 1.5 s after a reel starts; tap to pause and they come back up so you can subscribe
- Reels discover new creators similar to your channels

## 6.3
- Reels discover new creators: Shorts similar to your subscribed channels, from people you don't follow yet, take turns with your channels and popular Shorts
- Faster lists, lighter thumbnails, quicker Home

## 6.2
- Faster everywhere: lists scroll smoother (subscriptions, history and playlists are kept in memory instead of re-read on every row)
- Lighter thumbnails in lists: pictures load quicker and use less data
- Home loads faster (more done in parallel)
- Smoother seek-bar preview

## 6.1
- Cleaner player: the title bar under the video fades out 1 second after the play/pause controls and comes back when you tap the video
- Reels show "Subscribed" for channels you already follow

## 6.0
- Reels show "Subscribed" for channels you already follow (no more double subscribing)
- Subscriptions are matched by channel, so the same channel is never added twice
- Fast Reels: the next reel is pre-loaded while you watch

## 5.9
- Much faster Reels: the next reel is loaded and buffered while you watch, so swiping up starts it instantly
- Reels start playing sooner (popular Shorts first, your channels mixed in as they load)
- Back after the floating window returns to your list

## 5.8
- Fixed: after the floating window, going Back from full screen closed the app; it now returns to your list
- Reels tab: full-screen Shorts, swipe up for next

## 5.7
- New Reels tab: full-screen Shorts from your channels plus popular ones. Swipe up for next, down for previous, tap to pause, subscribe right from the reel

## 5.6
- Screen stays on while a video is playing (turns off normally when paused)

## 5.5
- Home and Subs are now different: Subs shows only your subscribed channels, Home shows new suggestions (related to what you watch, plus trending) without your subscriptions or videos you've already seen
- Menus open fully on tablets

## 5.4
- Fixed: Settings and other menus opened only partly on tablets; they now open fully
- Menus are a comfortable width on big screens
- Quality no longer drops by mistake while the floating window opens

## 5.3
- Smooth background play: when MBplayer is in the background only the sound plays, so other apps don't make it stutter
- Floating window plays at up to 480p (less work for the tablet)
- Auto quality steps down if the device keeps dropping frames
- Mini preview picture above the seek bar while you drag

## 5.2
- Mini preview picture above the seek bar while you drag through a video

## 5.1
- "Developed by MrBali83 · MrBali83.eu" in Settings (tap to open the website)

## 5.0
- Skips sponsors, self-promo and "subscribe" reminders automatically (SponsorBlock, toggle in ⚙)
- Watch later and your own playlists: tap ＋ under a video, open them from the Saved tab
- Subtitles: ⚙ in the player → Subtitles, pick a language (remembered for next videos)
- More reliable updates: new installer that stops playback first and reports errors
- Bigger video buffer (5 minutes ahead) for smooth playback on slow internet

## 4.6
- Bigger video buffer: loads up to 5 minutes ahead, so slow internet or a running download doesn't cause hiccups
- Pulling the video down now leaves only the floating window (the app goes to the background)

## 4.5
- Pulling the video down now leaves only the floating window (the app goes to the background)

## 4.4
- Fixed in-app update on Samsung tablets (the "allow install" screen no longer jumps away)
- Updates are also saved to Downloads/MBplayer, so you can install from My Files if needed

## 4.3
- Pull down anywhere on the video to shrink it into the floating window (works while loading too)

## 4.2
- Better on older Android tablets: quality menu only shows sizes and formats the device can play
- Fixed squashed buttons and tabs on Android 7 (spacing was ignored there)
- Build now checks every feature against Android 7 and newer

## 4.1
- Menus slide up from the bottom: swipe down to close
- Swipe down on a video to minimize it to the floating player

## 4.0
- New 🏠 Home tab: trending videos mixed with suggestions based on your subscriptions
- Subscribe button on every video in the lists
- Tap Home again for fresh suggestions
- Fix: search bar no longer hides under the status bar

## 3.9
- Quality up to 8K: pick 1440p, 4K or 8K when the video has it
- "What's new" notes in the store description

## 3.8
- Videos YouTube blocks (some kids/licensed videos) open in a web player
- Tablet: title and buttons stay visible in landscape
- Lower quality automatically if the device can't decode a video

## 3.6
- Update button in Settings (checks the store on launch too)
- Tap a channel name to see all its videos

## 3.5
- Floating mini-player (picture-in-picture)
- Tap the notification to open the player
- Random next video from your subscriptions
