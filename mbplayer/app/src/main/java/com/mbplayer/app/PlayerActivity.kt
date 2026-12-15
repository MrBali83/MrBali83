package com.mbplayer.app

import android.content.ComponentName
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.dash.DashMediaSource
import androidx.media3.exoplayer.dash.manifest.DashManifestParser
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.media3.ui.PlayerView
import com.google.common.util.concurrent.ListenableFuture
import org.schabi.newpipe.extractor.MediaFormat
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.services.youtube.dashmanifestcreators.YoutubeProgressiveDashManifestCreator
import org.schabi.newpipe.extractor.stream.AudioTrackType
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.Stream
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.VideoStream
import kotlin.concurrent.thread

class PlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_URL = "url"
        private const val PREFS = "settings"
        private const val KEY_QUALITY = "quality"
        private val POST_BODY = byteArrayOf(0x78, 0)
    }

    private lateinit var player: ExoPlayer
    private lateinit var qualityButton: TextView
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var info: StreamInfo? = null
    private var fallback: MediaSource? = null
    private var requestNumber = 0L

    private val errorListener = object : Player.Listener {
        override fun onPlayerError(error: PlaybackException) {
            val fb = fallback
            if (fb != null) {
                // Retry with the combined (lower quality) stream.
                fallback = null
                player.setMediaSource(fb, player.currentPosition)
                player.prepare()
            } else {
                toast("Playback error: ${error.message}")
            }
        }
    }

    /**
     * YouTube servers throttle long open-ended downloads, which made videos stall.
     * Like browsers, request small chunks with a `range` URL parameter.
     */
    private fun youtubeDataSource(rangeParameter: Boolean): DataSource.Factory = ResolvingDataSource.Factory(
        DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)
    ) { spec ->
        var url = spec.uri.toString()
        var newSpec = spec
        if (spec.uri.path?.startsWith("/videoplayback") == true) {
            if (!url.contains("&rn=")) url += "&rn=${requestNumber++}"
            if (rangeParameter && (spec.position != 0L || spec.length != C.LENGTH_UNSET.toLong())) {
                val end = if (spec.length == C.LENGTH_UNSET.toLong()) "" else (spec.position + spec.length - 1).toString()
                url += "&range=${spec.position}-$end"
                newSpec = spec.buildUpon().setPosition(0).setLength(C.LENGTH_UNSET.toLong()).build()
            }
            newSpec = newSpec.buildUpon().setHttpMethod(DataSpec.HTTP_METHOD_POST).setHttpBody(POST_BODY).build()
        }
        val headers = mutableMapOf("User-Agent" to USER_AGENT)
        if (YoutubeParsingHelper.isWebStreamingUrl(url)) {
            headers["Origin"] = "https://www.youtube.com"
            headers["Referer"] = "https://www.youtube.com/"
        } else if (YoutubeParsingHelper.isVisionOsStreamingUrl(url)) {
            headers["User-Agent"] = YoutubeParsingHelper.getVisionOsUserAgent(null)
        }
        newSpec.withUri(Uri.parse(url)).withAdditionalHeaders(headers)
    }

    private val dashDataSource by lazy { youtubeDataSource(rangeParameter = true) }
    private val plainDataSource by lazy { youtubeDataSource(rangeParameter = false) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_player)

        val url = intent.getStringExtra(EXTRA_URL)
            ?: intent.getStringExtra(Intent.EXTRA_TEXT)?.let { Regex("https?://\\S+").find(it)?.value }
        if (url == null) {
            toast("No video link")
            finish()
            return
        }

        player = PlayerHolder.get(this)
        player.addListener(errorListener)
        findViewById<PlayerView>(R.id.playerView).player = player
        qualityButton = findViewById(R.id.quality)
        qualityButton.setOnClickListener { showQualityPicker() }
        updatePanel(resources.configuration)

        // Connecting starts the background service (media notification, background play).
        controllerFuture = MediaController.Builder(
            this, SessionToken(this, ComponentName(this, PlaybackService::class.java))
        ).buildAsync()

        val loading = findViewById<ProgressBar>(R.id.loading)
        thread {
            val result = runCatching { StreamInfo.getInfo(ServiceList.YouTube, url) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess {
                    info = it
                    showInfo(it)
                    play(0L)
                }.onFailure { toast("Could not load video: ${it.message}") }
            }
        }
    }

    private fun showInfo(info: StreamInfo) {
        findViewById<TextView>(R.id.videoTitle).text = info.name
        findViewById<TextView>(R.id.channelName).text = info.uploaderName
        Library.addToHistory(
            this,
            Video(info.url, info.name, info.uploaderName, info.thumbnails.maxByOrNull { it.height }?.url, info.duration)
        )
        val channelUrl = info.uploaderUrl ?: return
        val button = findViewById<TextView>(R.id.subscribe)
        fun render(subscribed: Boolean) {
            button.text = if (subscribed) "Subscribed" else "Subscribe"
            button.setBackgroundColor(if (subscribed) 0xFF272727.toInt() else 0xFFE53935.toInt())
        }
        render(Library.isSubscribed(this, channelUrl))
        button.visibility = View.VISIBLE
        button.setOnClickListener {
            render(Library.toggleSubscription(this, Channel(channelUrl, info.uploaderName ?: channelUrl)))
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        updatePanel(newConfig)
    }

    /** Landscape = video only. */
    private fun updatePanel(config: Configuration) {
        findViewById<View>(R.id.infoPanel).visibility =
            if (config.orientation == Configuration.ORIENTATION_LANDSCAPE) View.GONE else View.VISIBLE
    }

    private val prefs get() = getSharedPreferences(PREFS, MODE_PRIVATE)

    /** MP4 video-only streams, best codec support first (H.264), highest first. */
    private fun videoChoices(info: StreamInfo): List<VideoStream> {
        val mp4 = info.videoOnlyStreams.filter { usable(it) && it.format == MediaFormat.MPEG_4 }
        val avc = mp4.filter { it.codec?.startsWith("avc1") == true }
        return (avc.ifEmpty { mp4 }).distinctBy { it.height }.sortedByDescending { it.height }
    }

    private fun showQualityPicker() {
        val choices = videoChoices(info ?: return)
        if (choices.isEmpty()) return
        val labels = choices.map { "${it.height}p" }.toTypedArray()
        val current = choices.indexOfFirst { it.height <= prefs.getInt(KEY_QUALITY, 1080) }
        AlertDialog.Builder(this)
            .setTitle("Quality")
            .setSingleChoiceItems(labels, current) { dialog, which ->
                prefs.edit().putInt(KEY_QUALITY, choices[which].height).apply()
                dialog.dismiss()
                play(player.currentPosition)
            }
            .show()
    }

    private fun play(position: Long) {
        val info = info ?: return
        val source = buildSource(info)
        if (source == null) {
            toast("No playable stream found")
            return
        }
        player.setMediaSource(source, position)
        player.playWhenReady = true
        player.prepare()
    }

    private fun mediaItem(info: StreamInfo, uri: String) = MediaItem.Builder()
        .setUri(uri)
        .setMediaMetadata(
            MediaMetadata.Builder()
                .setTitle(info.name)
                .setArtist(info.uploaderName)
                .setArtworkUri(info.thumbnails.maxByOrNull { it.height }?.url?.let(Uri::parse))
                .build()
        )
        .build()

    private fun usable(stream: Stream) =
        stream.isUrl && stream.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP

    private fun progressive(info: StreamInfo, stream: Stream): MediaSource =
        ProgressiveMediaSource.Factory(plainDataSource).createMediaSource(mediaItem(info, stream.content))

    /** Plays a separate video or audio stream as DASH, so it is fetched in small chunks. */
    private fun dash(info: StreamInfo, stream: Stream): MediaSource = runCatching {
        val manifest = YoutubeProgressiveDashManifestCreator.fromProgressiveStreamingUrl(
            stream.content, stream.itagItem!!, info.duration
        )
        val parsed = DashManifestParser().parse(Uri.parse(stream.content), manifest.byteInputStream())
        DashMediaSource.Factory(dashDataSource).createMediaSource(parsed, mediaItem(info, stream.content))
    }.getOrElse { progressive(info, stream) }

    private fun buildSource(info: StreamInfo): MediaSource? {
        // Live streams
        if (!info.hlsUrl.isNullOrEmpty() && info.videoOnlyStreams.isEmpty()) {
            qualityButton.visibility = View.GONE
            return HlsMediaSource.Factory(plainDataSource).createMediaSource(mediaItem(info, info.hlsUrl))
        }

        val muxed = info.videoStreams
            .filter { usable(it) && it.format == MediaFormat.MPEG_4 }
            .maxByOrNull { it.height }
            ?.let { progressive(info, it) }

        val choices = videoChoices(info)
        val wanted = prefs.getInt(KEY_QUALITY, 1080)
        val video = choices.firstOrNull { it.height <= wanted } ?: choices.lastOrNull()
        val audio = info.audioStreams
            .filter { usable(it) && it.format == MediaFormat.M4A }
            .filter { it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL }
            .maxByOrNull { it.averageBitrate }

        if (video != null && audio != null) {
            qualityButton.text = "${video.height}p"
            qualityButton.visibility = View.VISIBLE
            fallback = muxed
            return MergingMediaSource(dash(info, video), dash(info, audio))
        }
        qualityButton.visibility = View.GONE
        return muxed
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    override fun onDestroy() {
        super.onDestroy()
        if (!::player.isInitialized) return
        player.removeListener(errorListener)
        // Back button closes the video; leaving with Home keeps it playing.
        if (isFinishing) {
            player.stop()
            player.clearMediaItems()
        }
        controllerFuture?.let { MediaController.releaseFuture(it) }
    }
}
