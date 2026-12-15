package com.mbplayer.app

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Bundle
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.dash.DashMediaSource
import androidx.media3.exoplayer.dash.manifest.DashManifestParser
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.media3.ui.PlayerView
import org.schabi.newpipe.extractor.MediaFormat
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.channel.ChannelInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabs
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.services.youtube.dashmanifestcreators.YoutubeProgressiveDashManifestCreator
import org.schabi.newpipe.extractor.stream.AudioTrackType
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.Stream
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import org.w3c.dom.Element
import java.io.StringWriter
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import javax.xml.parsers.DocumentBuilderFactory
import javax.xml.transform.TransformerFactory
import javax.xml.transform.dom.DOMSource
import javax.xml.transform.stream.StreamResult
import kotlin.concurrent.thread

/**
 * Reels: full-screen Shorts from your subscribed channels plus popular ones.
 * Swipe up for the next, down for the previous, tap to pause.
 */
class ReelsActivity : AppCompatActivity() {
    private lateinit var player: ExoPlayer
    private lateinit var playerView: PlayerView
    private lateinit var loading: ProgressBar
    private lateinit var title: TextView
    private lateinit var channel: TextView
    private lateinit var subscribe: TextView
    private val reels = mutableListOf<Video>()
    private var index = 0
    private var loadToken = 0
    private var requestNumber = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_reels)
        playerView = findViewById(R.id.reelPlayer)
        loading = findViewById(R.id.reelLoading)
        title = findViewById(R.id.reelTitle)
        channel = findViewById(R.id.reelChannel)
        subscribe = findViewById(R.id.reelSubscribe)

        // Pause the main player so two videos don't play at once.
        PlayerHolder.pause()
        player = ExoPlayer.Builder(this)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
            .build()
        player.repeatMode = Player.REPEAT_MODE_ONE
        player.addListener(object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                toast("Skipping: couldn't play this one")
                next()
            }
        })
        playerView.player = player
        playerView.useController = false
        playerView.keepScreenOn = true
        setUpGestures()
        loadReels()
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun setUpGestures() {
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true
            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                player.playWhenReady = !player.playWhenReady
                return true
            }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                val start = e1 ?: return false
                val dy = e2.y - start.y
                if (kotlin.math.abs(dy) < 80 * resources.displayMetrics.density || kotlin.math.abs(e2.x - start.x) > kotlin.math.abs(dy)) return false
                if (dy < 0) next() else previous()
                return true
            }
        })
        playerView.setOnTouchListener { _, event -> detector.onTouchEvent(event); true }
    }

    private fun loadReels() {
        loading.visibility = View.VISIBLE
        val subs = Library.subscriptions(this).shuffled().take(5)
        val watched = Library.history(this).take(100).mapNotNull { YoutubeLink.parse(it.url)?.id }.toSet()
        thread {
            val pool = Executors.newFixedThreadPool(4)
            val found = try {
                val fromSubs = subs.map { ch ->
                    Callable {
                        runCatching {
                            val info = ChannelInfo.getInfo(ServiceList.YouTube, ch.url)
                            val tab = info.tabs.firstOrNull { ChannelTabs.SHORTS in it.contentFilters }
                                ?: return@runCatching emptyList<Video>()
                            ChannelTabInfo.getInfo(ServiceList.YouTube, tab).relatedItems
                                .filterIsInstance<StreamInfoItem>().take(8).map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }
                val popular = listOf("#shorts", "funny #shorts").map { q ->
                    Callable {
                        runCatching {
                            val ex = ServiceList.YouTube.getSearchExtractor(q)
                            ex.fetchPage()
                            ex.initialPage.items.filterIsInstance<StreamInfoItem>()
                                .filter { it.isShortFormContent || (it.duration in 1..60) }
                                .map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }
                val mine = pool.invokeAll(fromSubs).flatMap { it.get() }.shuffled()
                val others = pool.invokeAll(popular).flatMap { it.get() }.shuffled()
                // Two from your channels, then one popular.
                val mixed = mutableListOf<Video>()
                val a = mine.iterator(); val b = others.iterator()
                while (a.hasNext() || b.hasNext()) {
                    if (a.hasNext()) mixed += a.next()
                    if (a.hasNext()) mixed += a.next()
                    if (b.hasNext()) mixed += b.next()
                }
                mixed.distinctBy { YoutubeLink.parse(it.url)?.id ?: it.url }
                    .sortedBy { YoutubeLink.parse(it.url)?.id in watched } // unseen first
            } finally {
                pool.shutdown()
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading.visibility = View.GONE
                if (found.isEmpty()) {
                    toast("No reels found. Try again later.")
                    finish()
                    return@runOnUiThread
                }
                reels.addAll(found)
                index = 0
                play()
            }
        }
    }

    private fun next() {
        if (index + 1 >= reels.size) {
            toast("That's all for now")
            return
        }
        index++
        play()
    }

    private fun previous() {
        if (index == 0) return
        index--
        play()
    }

    private fun play() {
        val video = reels[index]
        title.text = video.title
        channel.text = video.uploader ?: ""
        renderSubscribe(video)
        player.stop()
        loading.visibility = View.VISIBLE
        val token = ++loadToken
        thread {
            val result = runCatching {
                val info = StreamInfo.getInfo(ServiceList.YouTube, video.url)
                info to buildSource(info)
            }
            runOnUiThread {
                if (isDestroyed || token != loadToken) return@runOnUiThread
                loading.visibility = View.GONE
                val (info, source) = result.getOrNull() ?: run { next(); return@runOnUiThread }
                if (source == null) { next(); return@runOnUiThread }
                Library.addToHistory(this, video.copy(uploaderUrl = video.uploaderUrl ?: info.uploaderUrl))
                player.setMediaSource(source)
                player.prepare()
                player.playWhenReady = true
            }
        }
    }

    private fun renderSubscribe(video: Video) {
        val url = video.uploaderUrl
        if (url.isNullOrEmpty()) { subscribe.visibility = View.GONE; return }
        fun render(on: Boolean) {
            subscribe.text = if (on) "Subscribed" else "Subscribe"
            subscribe.setBackgroundColor(if (on) 0xCC272727.toInt() else 0xFFE53935.toInt())
        }
        render(Library.isSubscribed(this, url))
        subscribe.visibility = View.VISIBLE
        subscribe.setOnClickListener { render(Library.toggleSubscription(this, Channel(url, video.uploader ?: url))) }
        channel.setOnClickListener {
            startActivity(android.content.Intent(this, ChannelActivity::class.java)
                .putExtra(ChannelActivity.EXTRA_URL, url).putExtra(ChannelActivity.EXTRA_NAME, video.uploader))
        }
    }

    // ---- Streams (same chunked approach as the main player) ----

    private fun usable(s: Stream) = s.isUrl && s.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP

    private fun buildSource(info: StreamInfo): MediaSource? {
        val video = info.videoOnlyStreams
            .filter { usable(it) && it.itagItem != null && it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("avc1") == true }
            .filter { it.height <= 1080 }
            .maxByOrNull { it.height }
        val audio = info.audioStreams
            .filter { usable(it) && it.format == MediaFormat.M4A && it.itagItem != null }
            .filter { it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL }
            .maxByOrNull { it.averageBitrate }
        if (video != null && audio != null) runCatching { return dash(info, video, audio) }
        val muxed = info.videoStreams.filter { usable(it) && it.format == MediaFormat.MPEG_4 }.maxByOrNull { it.height }
            ?: return null
        return ProgressiveMediaSource.Factory(source(false)).createMediaSource(MediaItem.fromUri(muxed.content))
    }

    private fun dash(info: StreamInfo, video: Stream, audio: Stream): MediaSource {
        fun manifest(s: Stream) = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(
            YoutubeProgressiveDashManifestCreator.fromProgressiveStreamingUrl(s.content, s.itagItem!!, info.duration)
                .byteInputStream()
        )
        val doc = manifest(video)
        val audioSet = doc.importNode(manifest(audio).getElementsByTagName("AdaptationSet").item(0), true) as Element
        audioSet.setAttribute("id", "1")
        doc.getElementsByTagName("Period").item(0).appendChild(audioSet)
        val out = StringWriter()
        TransformerFactory.newInstance().newTransformer().transform(DOMSource(doc), StreamResult(out))
        val parsed = DashManifestParser().parse(Uri.parse(video.content), out.toString().byteInputStream())
        return DashMediaSource.Factory(source(true)).createMediaSource(parsed, MediaItem.fromUri(video.content))
    }

    private fun source(rangeParameter: Boolean): DataSource.Factory = ResolvingDataSource.Factory(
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
            newSpec = newSpec.buildUpon().setHttpMethod(DataSpec.HTTP_METHOD_POST).setHttpBody(byteArrayOf(0x78, 0)).build()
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

    override fun onStart() {
        super.onStart()
        if (reels.isNotEmpty()) player.playWhenReady = true
    }

    override fun onStop() {
        super.onStop()
        player.playWhenReady = false
    }

    override fun onDestroy() {
        super.onDestroy()
        player.release()
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()
}
