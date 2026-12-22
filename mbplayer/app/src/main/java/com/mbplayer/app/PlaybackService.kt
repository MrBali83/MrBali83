package com.mbplayer.app

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.CommandButton
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/** One shared player, so audio keeps going when the app is in the background. */
object PlayerHolder {
    private var player: ExoPlayer? = null

    /** What ⏭ (notification, lock screen, headphones) does: set by the open player screen. */
    var onNext: (() -> Unit)? = null

    /**
     * Buffers up to 5 minutes ahead (default is 50 s) so a slow or shared connection,
     * e.g. while downloading, doesn't cause hiccups. Capped by memory for older tablets.
     */
    private fun bigBuffer(): DefaultLoadControl {
        val bytes = (Runtime.getRuntime().maxMemory() / 3)
            .coerceIn(32L * 1024 * 1024, 200L * 1024 * 1024).toInt()
        return DefaultLoadControl.Builder()
            // Start (and resume after a jump) with 1 s of video ready instead of 2 s; after a
            // stall wait for 2.5 s so it doesn't stutter again right away.
            .setBufferDurationsMs(60_000, 300_000, 1_000, 2_500)
            .setTargetBufferBytes(bytes)
            .setPrioritizeTimeOverSizeThresholds(false)
            .build()
    }

    fun pause() {
        player?.pause()
    }

    fun stop() {
        player?.stop()
        player?.clearMediaItems()
    }

    fun get(context: Context): ExoPlayer = player ?: ExoPlayer.Builder(context.applicationContext)
        .setAudioAttributes(attrs, true)
        .setHandleAudioBecomingNoisy(true)
        .setWakeMode(C.WAKE_MODE_NETWORK)
        .setLoadControl(bigBuffer())
        // A jump on the seek bar may land up to 2 s from the exact spot, at the start of the next
        // chunk: no need to download and decode the part before it, so the jump plays sooner.
        .setSeekParameters(androidx.media3.exoplayer.SeekParameters(2_000_000L, 2_000_000L))
        .setTrackSelector(
            androidx.media3.exoplayer.trackselection.DefaultTrackSelector(context.applicationContext, CappedSelection.Factory())
        )
        .build()
        .also { player = it; watchOtherApps(context.applicationContext) }

    /**
     * Another app starts playing (e.g. a WhatsApp voice message): pause right away and let it
     * play at once; continue when it has finished. Done by watching what is playing instead of
     * fighting over audio focus, which made WhatsApp wait ~15 s before it could start.
     */
    private val attrs = AudioAttributes.Builder()
        .setUsage(C.USAGE_MEDIA)
        .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
        .build()
    private var pausedForOtherApp = false
    private var pausedAt = 0L

    /** A play command from outside the app (speaker, lock screen, system) while we stepped aside
     *  for another app. The 15.3 report showed one arriving each time WhatsApp started, which
     *  took the sound back and stopped WhatsApp. The in-app play button doesn't come this way. */
    fun blockOutsidePlay(ctx: Context): Boolean {
        if (!pausedForOtherApp) return false
        if (android.os.SystemClock.elapsedRealtime() - pausedAt > 10 * 60_000L) { pausedForOtherApp = false; return false }
        ErrorLog.add(ctx, "Other app", "Ignored an outside play command while the other app has the sound")
        return true
    }

    // Step aside fully: silence at once, give the sound focus away so the other app (WhatsApp)
    // gets it immediately, then pause.
    private fun stepAside(p: ExoPlayer) {
        p.volume = 0f
        p.setAudioAttributes(attrs, false)
        p.pause()
    }

    // Take the sound back (other app finished, or you pressed play yourself).
    private fun takeBack(p: ExoPlayer) {
        p.setAudioAttributes(attrs, true)
        p.volume = 1f
    }

    private var baseline = -1
    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private var audioManager: android.media.AudioManager? = null
    @androidx.annotation.RequiresApi(26)
    private fun countSounds(configs: List<android.media.AudioPlaybackConfiguration>) = configs.count {
        val u = it.audioAttributes.usage
        // WhatsApp voice messages show up as "unknown" (usage 0), so count those too.
        u == android.media.AudioAttributes.USAGE_MEDIA || u == android.media.AudioAttributes.USAGE_VOICE_COMMUNICATION ||
            u == android.media.AudioAttributes.USAGE_GAME || u == android.media.AudioAttributes.USAGE_UNKNOWN
    }
    private val resumeIfDone = Runnable {
        val p = player ?: return@Runnable
        if (android.os.Build.VERSION.SDK_INT < 26) return@Runnable
        val now = audioManager?.activePlaybackConfigurations?.let { countSounds(it) } ?: 0
        if (pausedForOtherApp && !p.playWhenReady && now < baseline) {
            pausedForOtherApp = false
            takeBack(p)
            p.play()
        }
    }
    private var lastDesc = ""
    private var watching = false
    private fun watchOtherApps(ctx: Context) {
        if (watching || android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.O) return
        watching = true
        val am = ctx.getSystemService(android.media.AudioManager::class.java) ?: return
        audioManager = am
        am.registerAudioPlaybackCallback(object : android.media.AudioManager.AudioPlaybackCallback() {
            override fun onPlaybackConfigChanged(configs: MutableList<android.media.AudioPlaybackConfiguration>) {
                val p = player ?: return
                // Diagnostics for the problem report: what Android says is playing right now.
                if (p.mediaItemCount > 0) {
                    val desc = configs.joinToString { c ->
                        val a = c.audioAttributes
                        "usage ${a.usage}/type ${a.contentType}"
                    }.ifEmpty { "nothing" }
                    // Only worth a line when another app's sound is involved (keeps the report readable).
                    val othersInvolved = configs.any { it.audioAttributes.usage != android.media.AudioAttributes.USAGE_MEDIA } ||
                        lastDesc.contains("usage 0") || lastDesc.contains("usage 2")
                    if (desc != lastDesc && othersInvolved) {
                        ErrorLog.add(ctx, "Sound check", "Playing on phone: $desc", "MBplayer playing=${p.isPlaying}")
                    }
                    lastDesc = desc
                }
                val sounds = countSounds(configs)
                if (p.isPlaying && sounds >= 2) {
                    // Ours + another one: step aside.
                    pausedForOtherApp = true
                    pausedAt = android.os.SystemClock.elapsedRealtime()
                    baseline = -1
                    stepAside(p)
                    ErrorLog.add(ctx, "Other app", "Muted, gave sound to the other app and paused")
                    // Bug in 15.1–15.4: this same report (which still listed our own sound) set the
                    // "other app playing" count to 2, so the next report (WhatsApp alone = 1) looked
                    // like it had finished and the video restarted at once. Count from the next report.
                    return
                }
                if (pausedForOtherApp && !p.playWhenReady) {
                    // First report after pausing = "other app still playing" (phones differ in
                    // whether our paused player is still listed). Fewer than that = it finished,
                    // but only if it stays that way for 1.5 s (streams blink while starting).
                    if (baseline < 0 && sounds > 0) baseline = sounds
                    else if (baseline > 0 && sounds < baseline) {
                        main.removeCallbacks(resumeIfDone)
                        main.postDelayed(resumeIfDone, 1500)
                    }
                }
            }
        }, main)
        // If you press play or pause yourself, it's your choice again.
        player?.addListener(object : androidx.media3.common.Player.Listener {
            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
                if (reason == androidx.media3.common.Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST && playWhenReady && pausedForOtherApp) {
                    pausedForOtherApp = false
                    player?.let { takeBack(it) }
                }
            }
        })
    }

    fun clear() {
        player = null
    }
}

/**
 * Video quality that follows what is on screen, without ever stopping the sound:
 * full quality on screen, at most 480p in the floating window, lowest in the background.
 * Changes apply piece by piece as the video loads (no reload, no gap). When the video is
 * visible again, low-quality pieces already buffered are swapped for good ones within seconds.
 */
@OptIn(UnstableApi::class)
object VideoCap {
    @Volatile var maxHeight = Int.MAX_VALUE
    @Volatile private var recoverUntil = 0L

    fun set(height: Int) {
        if (height > maxHeight) recoverUntil = android.os.SystemClock.elapsedRealtime() + 60_000
        maxHeight = height
    }

    val recovering get() = android.os.SystemClock.elapsedRealtime() < recoverUntil
}

@OptIn(UnstableApi::class)
class CappedSelection(
    group: androidx.media3.common.TrackGroup, tracks: IntArray, type: Int,
    meter: androidx.media3.exoplayer.upstream.BandwidthMeter,
    checkpoints: List<androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection.AdaptationCheckpoint>,
) : androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection(
    group, tracks, type, meter,
    10_000L, // buffered before going up in quality
    0L, // may go down right away (needed so leaving the app lowers quality)
    600_000L, // normally never throw away buffered video...
    Int.MAX_VALUE, Int.MAX_VALUE, 0.7f, 0.75f, checkpoints, androidx.media3.common.util.Clock.DEFAULT,
) {
    // ...except right after coming back, to replace low-quality background pieces quickly.
    override fun getMinDurationToRetainAfterDiscardUs(): Long =
        if (VideoCap.recovering) 8_000_000L else super.getMinDurationToRetainAfterDiscardUs()

    override fun canSelectFormat(format: androidx.media3.common.Format, trackBitrate: Int, effectiveBitrate: Long): Boolean {
        val h = if (format.width > 0 && format.height > 0) minOf(format.width, format.height) else format.height
        if (h > 0 && h > VideoCap.maxHeight) return false
        return super.canSelectFormat(format, trackBitrate, effectiveBitrate)
    }

    class Factory : androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection.Factory() {
        override fun createAdaptiveTrackSelection(
            group: androidx.media3.common.TrackGroup, tracks: IntArray, type: Int,
            bandwidthMeter: androidx.media3.exoplayer.upstream.BandwidthMeter,
            adaptationCheckpoints: com.google.common.collect.ImmutableList<
                androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection.AdaptationCheckpoint>,
        ): androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection =
            CappedSelection(group, tracks, type, bandwidthMeter, adaptationCheckpoints)
    }
}

/** Keeps playback alive in the background and shows the media notification. */
class PlaybackService : MediaSessionService() {
    private var session: MediaSession? = null
    private val closeCommand = SessionCommand("com.mbplayer.app.CLOSE", Bundle.EMPTY)

    @OptIn(UnstableApi::class)
    override fun onCreate() {
        super.onCreate()
        // Tapping the notification opens the player screen.
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, PlayerActivity::class.java).setAction(PlayerActivity.ACTION_RESUME)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        // Notification layout: ✕  ⏯  ⏭.
        // ✕ in the notification: stop and close the player.
        val close = CommandButton.Builder(CommandButton.ICON_STOP)
            .setDisplayName("Close")
            .setCustomIconResId(R.drawable.ic_close)
            .setSessionCommand(closeCommand)
            .setSlots(CommandButton.SLOT_BACK, CommandButton.SLOT_OVERFLOW)
            .build()
        // ⏭ always offered; it plays the next video picked by the player screen.
        val withNext = object : androidx.media3.common.ForwardingPlayer(PlayerHolder.get(this)) {
            private val nextCommands = listOf(
                androidx.media3.common.Player.COMMAND_SEEK_TO_NEXT,
                androidx.media3.common.Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM)

            override fun getAvailableCommands(): androidx.media3.common.Player.Commands =
                super.getAvailableCommands().buildUpon().addAll(*nextCommands.toIntArray()).build()

            override fun isCommandAvailable(command: Int) = command in nextCommands || super.isCommandAvailable(command)
            override fun hasNextMediaItem() = true
            override fun seekToNext() { PlayerHolder.onNext?.invoke() }
            override fun seekToNextMediaItem() { PlayerHolder.onNext?.invoke() }
            override fun play() { if (!PlayerHolder.blockOutsidePlay(this@PlaybackService)) super.play() }
            override fun setPlayWhenReady(playWhenReady: Boolean) {
                if (playWhenReady && PlayerHolder.blockOutsidePlay(this@PlaybackService)) return
                super.setPlayWhenReady(playWhenReady)
            }

        }
        session = MediaSession.Builder(this, withNext)
            .setSessionActivity(open)
            .setMediaButtonPreferences(listOf(close))
            .setCallback(object : MediaSession.Callback {
                override fun onConnect(
                    session: MediaSession, controller: MediaSession.ControllerInfo
                ): MediaSession.ConnectionResult = MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                    .setAvailableSessionCommands(
                        MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon().add(closeCommand).build()
                    )
                    .build()

                override fun onCustomCommand(
                    session: MediaSession, controller: MediaSession.ControllerInfo,
                    customCommand: SessionCommand, args: Bundle
                ): ListenableFuture<SessionResult> {
                    if (customCommand.customAction == closeCommand.customAction) {
                        PlayerHolder.stop()
                        PlayerActivity.closeFromNotification()
                        stopSelf()
                    }
                    return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
                }
            })
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

    /** App swiped away from recents: stop unless it's still playing. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        val p = session?.player
        if (p == null || !p.playWhenReady || p.mediaItemCount == 0) {
            p?.stop()
            stopSelf()
        }
    }

    override fun onDestroy() {
        session?.run {
            player.release()
            release()
        }
        session = null
        PlayerHolder.clear()
        super.onDestroy()
    }
}
