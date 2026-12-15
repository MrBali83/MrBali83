package com.mbplayer.app

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.pm.ActivityInfo
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.HttpDataSource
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
import org.w3c.dom.Element
import java.io.File
import java.io.StringWriter
import javax.xml.parsers.DocumentBuilderFactory
import javax.xml.transform.TransformerFactory
import javax.xml.transform.dom.DOMSource
import javax.xml.transform.stream.StreamResult
import kotlin.concurrent.thread

class PlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_URL = "url"
        private const val PREFS = "settings"
        private const val KEY_QUALITY = "quality_height"
        private const val SEEK_MS = 15_000L
        private val POST_BODY = byteArrayOf(0x78, 0)
    }

    private lateinit var player: ExoPlayer
    private lateinit var playerView: PlayerView
    private lateinit var hint: TextView
    private var fastForwarding = false
    private var normalSpeed = 1f
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var info: StreamInfo? = null
    private var fallback: MediaSource? = null
    private var requestNumber = 0L

    private var videoUrl = ""
    private var retries = 0

    private val errorListener = object : Player.Listener {
        override fun onPlayerError(error: PlaybackException) {
            val position = player.currentPosition
            val network = error.errorCode in 2000..2999
            if (network && retries < 3) {
                // Stream links can expire or get refused mid-video: fetch fresh ones and resume.
                retries++
                loadVideo(position)
                return
            }
            val fb = fallback
            if (fb != null) {
                // Last resort: the combined (lower quality) stream.
                fallback = null
                player.setMediaSource(fb, position)
                player.prepare()
            } else {
                val code = (error.cause as? HttpDataSource.InvalidResponseCodeException)?.responseCode
                toast("Playback error: ${error.errorCodeName}" + (code?.let { " (HTTP $it)" } ?: ""))
            }
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (isPlaying) retries = 0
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

        val raw = intent.getStringExtra(EXTRA_URL)
            ?: intent.dataString
            ?: intent.getStringExtra(Intent.EXTRA_TEXT)
        val link = raw?.let { YoutubeLink.parse(it) }
        if (link == null) {
            toast("Not a YouTube video link")
            finish()
            return
        }
        videoUrl = link.url

        player = PlayerHolder.get(this)
        player.addListener(errorListener)
        playerView = findViewById(R.id.playerView)
        playerView.player = player
        hint = findViewById(R.id.hint)
        // Take over the player's gear button: Quality + Playback speed.
        playerView.findViewById<View>(androidx.media3.ui.R.id.exo_settings)?.setOnClickListener { showSettings() }
        playerView.setFullscreenButtonClickListener { fullscreen ->
            requestedOrientation = if (fullscreen) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            else ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        }
        setUpGestures()
        updatePanel(resources.configuration)

        // Connecting starts the background service (media notification, background play).
        controllerFuture = MediaController.Builder(
            this, SessionToken(this, ComponentName(this, PlaybackService::class.java))
        ).buildAsync()

        loadVideo(link.startMs)
    }

    private fun loadVideo(position: Long) {
        val loading = findViewById<ProgressBar>(R.id.loading)
        loading.visibility = View.VISIBLE
        val firstLoad = info == null
        thread {
            val result = runCatching { StreamInfo.getInfo(ServiceList.YouTube, videoUrl) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess {
                    info = it
                    if (firstLoad) showInfo(it)
                    setUpDownloads(it)
                    play(position)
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

    /** Landscape = video only, full screen. */
    private fun updatePanel(config: Configuration) {
        val landscape = config.orientation == Configuration.ORIENTATION_LANDSCAPE
        findViewById<View>(R.id.infoPanel).visibility = if (landscape) View.GONE else View.VISIBLE
        playerView.setFullscreenButtonState(landscape)
        val bars = WindowCompat.getInsetsController(window, window.decorView)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (landscape) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
    }

    /** Double-tap right/left = +15 s / -15 s. Hold = 2x speed until released. */
    @SuppressLint("ClickableViewAccessibility")
    private fun setUpGestures() {
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true

            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                playerView.performClick()
                return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
                val forward = e.x > playerView.width / 2f
                val target = player.currentPosition + if (forward) SEEK_MS else -SEEK_MS
                player.seekTo(target.coerceAtLeast(0L))
                flash(if (forward) "+15s  ▶▶" else "◀◀  -15s")
                return true
            }

            override fun onLongPress(e: MotionEvent) {
                if (!player.isPlaying) return
                normalSpeed = player.playbackParameters.speed
                player.setPlaybackSpeed(2f)
                fastForwarding = true
                hint.removeCallbacks(hideHint)
                hint.text = "2x  ▶▶"
                hint.visibility = View.VISIBLE
            }
        })
        playerView.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            if (fastForwarding && (event.action == MotionEvent.ACTION_UP || event.action == MotionEvent.ACTION_CANCEL)) {
                fastForwarding = false
                player.setPlaybackSpeed(normalSpeed)
                hint.visibility = View.GONE
            }
            true
        }
    }

    private val hideHint = Runnable { hint.visibility = View.GONE }

    private fun flash(text: String) {
        hint.text = text
        hint.visibility = View.VISIBLE
        hint.removeCallbacks(hideHint)
        hint.postDelayed(hideHint, 700)
    }

    private val prefs get() = getSharedPreferences(PREFS, MODE_PRIVATE)

    /** MP4 video-only streams, best codec support first (H.264), highest first. */
    private fun videoChoices(info: StreamInfo): List<VideoStream> {
        val mp4 = info.videoOnlyStreams.filter { usable(it) && it.format == MediaFormat.MPEG_4 && it.itagItem != null }
        val avc = mp4.filter { it.codec?.startsWith("avc1") == true }
        return (avc.ifEmpty { mp4 }).distinctBy { it.height }.sortedByDescending { it.height }
    }

    /** The player's gear button opens this menu. */
    private fun showSettings() {
        AlertDialog.Builder(this)
            .setItems(arrayOf("Quality", "Playback speed")) { _, which ->
                if (which == 0) showQualityPicker() else showSpeedPicker()
            }
            .show()
    }

    private fun showQualityPicker() {
        val heights = listOf(0) + videoChoices(info ?: return).map { it.height }
        if (heights.size == 1) {
            toast("Only one quality available for this video")
            return
        }
        val labels = heights.map { if (it == 0) "Auto" else "${it}p" }.toTypedArray()
        val current = heights.indexOf(prefs.getInt(KEY_QUALITY, 0)).coerceAtLeast(0)
        AlertDialog.Builder(this)
            .setTitle("Quality")
            .setSingleChoiceItems(labels, current) { dialog, which ->
                prefs.edit().putInt(KEY_QUALITY, heights[which]).apply()
                applyQuality()
                dialog.dismiss()
            }
            .show()
    }

    private fun showSpeedPicker() {
        val speeds = floatArrayOf(0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f)
        val labels = speeds.map { if (it == 1f) "Normal" else "${it}x" }.toTypedArray()
        val current = speeds.indexOfFirst { it == player.playbackParameters.speed }
        AlertDialog.Builder(this)
            .setTitle("Playback speed")
            .setSingleChoiceItems(labels, current) { dialog, which ->
                player.setPlaybackSpeed(speeds[which])
                dialog.dismiss()
            }
            .show()
    }

    /** Auto lets the player pick by connection speed; a fixed height pins it. Saved as default. */
    private fun applyQuality() {
        val h = prefs.getInt(KEY_QUALITY, 0)
        val params = player.trackSelectionParameters.buildUpon().clearVideoSizeConstraints()
        if (h > 0) params.setMaxVideoSize(Int.MAX_VALUE, h).setMinVideoSize(0, h)
        else params.setMinVideoSize(0, 0)
        player.trackSelectionParameters = params.build()
    }

    private fun play(position: Long) {
        val info = info ?: return
        val source = buildSource(info)
        if (source == null) {
            toast("No playable stream found")
            return
        }
        applyQuality()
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

    /**
     * One DASH manifest with every video quality plus the audio track, so streams are
     * fetched in small chunks and quality can switch without reloading.
     */
    private fun dash(info: StreamInfo, videos: List<VideoStream>, audio: Stream): MediaSource {
        fun manifest(stream: Stream) = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(
            YoutubeProgressiveDashManifestCreator.fromProgressiveStreamingUrl(
                stream.content, stream.itagItem!!, info.duration
            ).byteInputStream()
        )
        val doc = manifest(videos.first())
        val videoSet = doc.getElementsByTagName("AdaptationSet").item(0) as Element
        for (v in videos.drop(1)) {
            val rep = manifest(v).getElementsByTagName("Representation").item(0)
            videoSet.appendChild(doc.importNode(rep, true))
        }
        val audioSet = doc.importNode(manifest(audio).getElementsByTagName("AdaptationSet").item(0), true) as Element
        audioSet.setAttribute("id", "1")
        doc.getElementsByTagName("Period").item(0).appendChild(audioSet)

        val out = StringWriter()
        TransformerFactory.newInstance().newTransformer().transform(DOMSource(doc), StreamResult(out))
        val parsed = DashManifestParser().parse(Uri.parse(videos.first().content), out.toString().byteInputStream())
        return DashMediaSource.Factory(dashDataSource).createMediaSource(parsed, mediaItem(info, videos.first().content))
    }

    private fun bestAudio(info: StreamInfo) = info.audioStreams
        .filter { usable(it) && it.format == MediaFormat.M4A && it.itagItem != null }
        .filter { it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL }
        .maxByOrNull { it.averageBitrate }

    private fun setUpDownloads(info: StreamInfo) {
        val videoBtn = findViewById<TextView>(R.id.downloadVideo)
        val audioBtn = findViewById<TextView>(R.id.downloadAudio)
        val audio = bestAudio(info) ?: return
        findViewById<View>(R.id.downloadRow).visibility = View.VISIBLE
        val name = Downloads.safeName(info.name)

        audioBtn.setOnClickListener {
            runDownload(audioBtn, "⬇ Audio") { progress ->
                val tmp = File(cacheDir, "dl_audio.m4a")
                Downloads.fetch(audio, tmp) { done, total -> progress(done, total) }
                Downloads.publish(applicationContext, tmp, "$name.m4a", "audio/mp4").also { tmp.delete() }
            }
        }
        videoBtn.setOnClickListener {
            val h = prefs.getInt(KEY_QUALITY, 0).let { if (it == 0) 1080 else it }
            val choices = videoChoices(info).filter { it.codec?.startsWith("avc1") == true }
            val video = choices.firstOrNull { it.height <= h } ?: choices.lastOrNull()
            if (video == null) {
                toast("No downloadable video format")
                return@setOnClickListener
            }
            runDownload(videoBtn, "⬇ Video") { progress ->
                val v = File(cacheDir, "dl_video.mp4")
                val a = File(cacheDir, "dl_video_audio.m4a")
                val out = File(cacheDir, "dl_out.mp4")
                val vTotal = video.itagItem?.contentLength ?: 0L
                val aTotal = audio.itagItem?.contentLength ?: 0L
                Downloads.fetch(video, v) { done, _ -> progress(done, vTotal + aTotal) }
                Downloads.fetch(audio, a) { done, _ -> progress(vTotal + done, vTotal + aTotal) }
                Downloads.mux(v, a, out)
                Downloads.publish(applicationContext, out, "$name (${video.height}p).mp4", "video/mp4")
                    .also { listOf(v, a, out).forEach(File::delete) }
            }
        }
    }

    /** Runs a download off the main thread, showing % on the button. */
    private fun runDownload(button: TextView, label: String, task: ((Long, Long) -> Unit) -> String) {
        if (!button.isEnabled) return
        button.isEnabled = false
        toast("Downloading…")
        val app = applicationContext
        thread {
            val result = runCatching {
                task { done, total ->
                    if (total > 0) button.post { button.text = "${(done * 100 / total).coerceAtMost(100)}%" }
                }
            }
            button.post {
                button.isEnabled = true
                button.text = label
                result.onSuccess { Toast.makeText(app, "Saved to $it", Toast.LENGTH_LONG).show() }
                    .onFailure { Toast.makeText(app, "Download failed: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun buildSource(info: StreamInfo): MediaSource? {
        // Live streams
        if (!info.hlsUrl.isNullOrEmpty() && info.videoOnlyStreams.isEmpty()) {
            return HlsMediaSource.Factory(plainDataSource).createMediaSource(mediaItem(info, info.hlsUrl))
        }

        val muxed = info.videoStreams
            .filter { usable(it) && it.format == MediaFormat.MPEG_4 }
            .maxByOrNull { it.height }
            ?.let { progressive(info, it) }

        val videos = videoChoices(info)
        val audio = bestAudio(info)

        if (videos.isNotEmpty() && audio != null) {
            fallback = muxed
            return runCatching { dash(info, videos, audio) }.getOrElse {
                // Manifest failed: play best single quality as plain downloads.
                val h = prefs.getInt(KEY_QUALITY, 0).let { if (it == 0) 1080 else it }
                val v = videos.firstOrNull { it.height <= h } ?: videos.last()
                MergingMediaSource(progressive(info, v), progressive(info, audio))
            }
        }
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
