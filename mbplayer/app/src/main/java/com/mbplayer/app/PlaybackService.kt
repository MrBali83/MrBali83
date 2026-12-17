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
            .setBufferDurationsMs(60_000, 300_000, 2_000, 4_000)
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
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
                .build(),
            true
        )
        .setHandleAudioBecomingNoisy(true)
        .setWakeMode(C.WAKE_MODE_NETWORK)
        .setLoadControl(bigBuffer())
        // When the connection turns out fast enough for better quality (usually ~1 minute in),
        // keep what is already buffered and switch on the next pieces, instead of throwing the
        // buffer away and reloading it (that caused a short stop early in the video).
        .setTrackSelector(
            androidx.media3.exoplayer.trackselection.DefaultTrackSelector(
                context.applicationContext,
                androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection.Factory(
                    10_000, 25_000, 600_000,
                    androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection.DEFAULT_BANDWIDTH_FRACTION
                )
            )
        )
        .build()
        .also { player = it }

    fun clear() {
        player = null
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
