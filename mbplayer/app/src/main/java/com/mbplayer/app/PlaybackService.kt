package com.mbplayer.app

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/** One shared player, so audio keeps going when the app is in the background. */
object PlayerHolder {
    private var player: ExoPlayer? = null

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
        .build()
        .also { player = it }

    fun clear() {
        player = null
    }
}

/** Keeps playback alive in the background and shows the media notification. */
class PlaybackService : MediaSessionService() {
    private var session: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        // Tapping the notification opens the player screen.
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, PlayerActivity::class.java).setAction(PlayerActivity.ACTION_RESUME)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        session = MediaSession.Builder(this, PlayerHolder.get(this)).setSessionActivity(open).build()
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
