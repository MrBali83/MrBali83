package com.mbplayer.app

import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.ProgressBar
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.media3.ui.PlayerView
import org.schabi.newpipe.extractor.MediaFormat
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.stream.AudioTrackType
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.Stream
import org.schabi.newpipe.extractor.stream.StreamInfo
import kotlin.concurrent.thread

class PlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_URL = "url"
        private const val MAX_HEIGHT = 1080
    }

    private var player: ExoPlayer? = null
    private var fallback: MediaSource? = null
    private var requestNumber = 0

    /** Adds the headers YouTube's stream servers expect, per request. */
    private val dataSourceFactory: DataSource.Factory = ResolvingDataSource.Factory(
        DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)
    ) { spec ->
        var url = spec.uri.toString()
        val isPlayback = spec.uri.path?.startsWith("/videoplayback") == true
        if (isPlayback && !url.contains("&rn=")) url += "&rn=${requestNumber++}"
        val headers = mutableMapOf("User-Agent" to USER_AGENT)
        if (YoutubeParsingHelper.isWebStreamingUrl(url)) {
            headers["Origin"] = "https://www.youtube.com"
            headers["Referer"] = "https://www.youtube.com/"
        } else if (YoutubeParsingHelper.isVisionOsStreamingUrl(url)) {
            headers["User-Agent"] = YoutubeParsingHelper.getVisionOsUserAgent(null)
        }
        spec.withUri(Uri.parse(url)).withAdditionalHeaders(headers)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_player)

        val url = intent.getStringExtra(EXTRA_URL)
            ?: intent.getStringExtra(android.content.Intent.EXTRA_TEXT)?.let { Regex("https?://\\S+").find(it)?.value }
        if (url == null) {
            Toast.makeText(this, "No video link", Toast.LENGTH_LONG).show()
            finish()
            return
        }

        val exo = ExoPlayer.Builder(this).build()
        player = exo
        findViewById<PlayerView>(R.id.playerView).player = exo
        exo.addListener(object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                val fb = fallback
                if (fb != null) {
                    // High-quality pair failed; retry with the combined (lower quality) stream.
                    fallback = null
                    val pos = exo.currentPosition
                    exo.setMediaSource(fb, pos)
                    exo.prepare()
                } else {
                    Toast.makeText(this@PlayerActivity, "Playback error: ${error.message}", Toast.LENGTH_LONG).show()
                }
            }
        })

        val loading = findViewById<ProgressBar>(R.id.loading)
        thread {
            val result = runCatching { StreamInfo.getInfo(ServiceList.YouTube, url) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess { play(it) }.onFailure {
                    Toast.makeText(this, "Could not load video: ${it.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun play(info: StreamInfo) {
        val exo = player ?: return
        title = info.name
        val source = buildSource(info)
        if (source == null) {
            Toast.makeText(this, "No playable stream found", Toast.LENGTH_LONG).show()
            return
        }
        exo.setMediaSource(source)
        exo.playWhenReady = true
        exo.prepare()
    }

    private fun progressive(stream: Stream): MediaSource =
        ProgressiveMediaSource.Factory(dataSourceFactory).createMediaSource(MediaItem.fromUri(stream.content))

    private fun usable(stream: Stream) =
        stream.isUrl && stream.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP

    private fun buildSource(info: StreamInfo): MediaSource? {
        // Live streams
        if (!info.hlsUrl.isNullOrEmpty() && info.videoOnlyStreams.isEmpty()) {
            return HlsMediaSource.Factory(dataSourceFactory).createMediaSource(MediaItem.fromUri(info.hlsUrl))
        }

        val muxed = info.videoStreams
            .filter { usable(it) && it.format == MediaFormat.MPEG_4 }
            .maxByOrNull { it.height }
            ?.let { progressive(it) }

        val video = info.videoOnlyStreams
            .filter { usable(it) && it.format == MediaFormat.MPEG_4 && it.height <= MAX_HEIGHT }
            .maxByOrNull { it.height }
        val audio = info.audioStreams
            .filter { usable(it) && it.format == MediaFormat.M4A }
            .filter { it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL }
            .maxByOrNull { it.averageBitrate }

        if (video != null && audio != null) {
            fallback = muxed
            return MergingMediaSource(progressive(video), progressive(audio))
        }
        return muxed
    }

    override fun onStop() {
        super.onStop()
        player?.pause()
    }

    override fun onDestroy() {
        super.onDestroy()
        player?.release()
        player = null
    }
}
