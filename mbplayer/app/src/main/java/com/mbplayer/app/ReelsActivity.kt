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
    /** Second player that already buffers the next reel, so swiping starts it instantly. */
    private lateinit var pre: ExoPlayer
    private var preIndex = -1
    private val infos = HashMap<String, StreamInfo>()
    private val fetching = HashSet<String>()
    private lateinit var playerView: PlayerView
    private lateinit var loading: ProgressBar
    private lateinit var title: TextView
    private lateinit var channel: TextView
    private lateinit var subscribe: TextView
    private lateinit var info: View
    private val hideInfo = Runnable {
        info.animate().translationY(info.height.toFloat()).alpha(0f).setDuration(250).start()
    }

    /** Title + Subscribe slide up; they slide away again after a moment while the reel plays. */
    private fun showInfo(stay: Boolean) {
        info.removeCallbacks(hideInfo)
        info.animate().translationY(0f).alpha(1f).setDuration(150).start()
        if (!stay) info.postDelayed(hideInfo, 1500)
    }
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
        info = findViewById(R.id.reelInfo)
        info.post { hideInfoNow() }
        // Edge-to-edge: hide status + navigation bars (swipe from the edge to see them).
        androidx.core.view.WindowCompat.setDecorFitsSystemWindows(window, false)
        androidx.core.view.WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
        }

        // Pause the main player so two videos don't play at once.
        PlayerHolder.pause()
        player = newPlayer()
        pre = newPlayer()
        playerView.player = player
        playerView.useController = false
        playerView.keepScreenOn = true
        setUpGestures()
        loadReels()
    }

    private fun newPlayer(): ExoPlayer = ExoPlayer.Builder(this)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true) // pauses for calls etc.
        // Start after half a second of video instead of 2.5 s.
        .setLoadControl(androidx.media3.exoplayer.DefaultLoadControl.Builder()
            .setBufferDurationsMs(10_000, 30_000, 500, 1_000).build())
        .build().also { p ->
            p.repeatMode = Player.REPEAT_MODE_ONE
            p.addListener(object : Player.Listener {
                // Spinner only while the visible reel is actually waiting for data.
                override fun onPlaybackStateChanged(state: Int) {
                    if (p === player) loading.visibility = if (state == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
                }
                override fun onPlayerError(error: PlaybackException) {
                    if (p !== player) { preIndex = -1; return }
                    toast("Skipping: couldn't play this one")
                    next()
                }
            })
        }

    @SuppressLint("ClickableViewAccessibility")
    private fun setUpGestures() {
        val density = resources.displayMetrics.density
        var downX = 0f
        var downY = 0f
        var dragging = false
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true
            // Tap reacts instantly (no double-tap wait): pause shows title + Subscribe, play hides them.
            override fun onSingleTapUp(e: MotionEvent): Boolean {
                if (dragging) return false
                player.playWhenReady = !player.playWhenReady
                if (player.playWhenReady) hideInfoNow() else showInfo(stay = true)
                return true
            }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                val start = e1 ?: return false
                val dy = e2.y - start.y
                if (kotlin.math.abs(dy) < 30 * density || kotlin.math.abs(e2.x - start.x) > kotlin.math.abs(dy)) return false
                swipe(dy < 0)
                return true
            }
        })
        // The reel follows your finger; let go past a short distance to snap to the next one.
        playerView.setOnTouchListener { _, event ->
            val flung = detector.onTouchEvent(event)
            val dy = event.rawY - downY
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = event.rawX; downY = event.rawY; dragging = false }
                MotionEvent.ACTION_MOVE -> if (kotlin.math.abs(dy) > 12 * density && kotlin.math.abs(dy) > kotlin.math.abs(event.rawX - downX)) {
                    dragging = true
                    playerView.translationY = dy * 0.5f
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (!flung && dragging && kotlin.math.abs(dy) > 60 * density) swipe(dy < 0)
                    else if (!flung) playerView.animate().translationY(0f).setDuration(120).start()
                }
            }
            true
        }
    }

    private var swiping = false

    /** Quick slide out, switch reel, slide back in. */
    private fun swipe(up: Boolean) {
        if (swiping) return
        if (up && index + 1 >= reels.size) { toast("That's all for now"); playerView.animate().translationY(0f).setDuration(120).start(); return }
        if (!up && index == 0) { playerView.animate().translationY(0f).setDuration(120).start(); return }
        swiping = true
        val h = playerView.height.toFloat()
        playerView.animate().translationY(if (up) -h * 0.35f else h * 0.35f).setDuration(90).withEndAction {
            if (up) next() else previous()
            playerView.translationY = if (up) h * 0.35f else -h * 0.35f
            playerView.animate().translationY(0f).setDuration(120).withEndAction { swiping = false }.start()
        }.start()
    }

    private fun hideInfoNow() {
        info.removeCallbacks(hideInfo)
        info.animate().cancel()
        info.translationY = info.height.toFloat().coerceAtLeast(400f)
        info.alpha = 0f
    }

    /** Popular Shorts first (fast) so playback starts right away; your channels' Shorts join in after. */
    private fun loadReels() {
        loading.visibility = View.VISIBLE
        val subs = Library.subscriptions(this).shuffled().take(5)
        val watched = Library.history(this).take(100).mapNotNull { YoutubeLink.parse(it.url)?.id }.toSet()
        fun clean(list: List<Video>) = list.distinctBy { YoutubeLink.parse(it.url)?.id ?: it.url }
            .filter { YoutubeLink.parse(it.url)?.id !in watched }
        thread {
            val popular = runCatching {
                val ex = ServiceList.YouTube.getSearchExtractor("#shorts")
                ex.fetchPage()
                ex.initialPage.items.filterIsInstance<StreamInfoItem>()
                    .filter { it.isShortFormContent || (it.duration in 1..60) }
                    .map { it.toVideo() }.shuffled()
            }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                if (popular.isNotEmpty()) {
                    reels.addAll(spread(clean(popular), emptyList()))
                    index = 0
                    play()
                }
            }
            val pool = Executors.newFixedThreadPool(4)
            val mine = try {
                pool.invokeAll(subs.map { ch ->
                    Callable {
                        runCatching {
                            val info = ChannelInfo.getInfo(ServiceList.YouTube, ch.url)
                            val tab = info.tabs.firstOrNull { ChannelTabs.SHORTS in it.contentFilters }
                                ?: return@runCatching emptyList<Video>()
                            ChannelTabInfo.getInfo(ServiceList.YouTube, tab).relatedItems
                                .filterIsInstance<StreamInfoItem>().take(8).map { it.toVideo() }
                                .map { v -> v.copy(uploaderUrl = ch.url, uploader = v.uploader ?: ch.name) }
                        }.getOrDefault(emptyList())
                    }
                }).flatMap { it.get() }.shuffled()
            } finally {
                pool.shutdown()
            }
            // Discovery: Shorts from creators you don't follow yet, similar to the ones you do
            // (related to your channels' Shorts, and searches around your channels' names).
            val ctx = this
            fun isShort(i: StreamInfoItem) = i.isShortFormContent || i.duration in 1..60
            fun fresh(v: Video) = v.uploaderUrl.isNullOrEmpty() || !Library.isSubscribed(ctx, v.uploaderUrl)
            val pool2 = Executors.newFixedThreadPool(5)
            val discover = try {
                val related = mine.take(3).map { seed ->
                    Callable {
                        runCatching {
                            StreamInfo.getInfo(ServiceList.YouTube, seed.url).relatedItems
                                .filterIsInstance<StreamInfoItem>().filter(::isShort).map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }
                val searches = subs.take(2).map { ch ->
                    Callable {
                        runCatching {
                            val ex = ServiceList.YouTube.getSearchExtractor("${ch.name} #shorts")
                            ex.fetchPage()
                            ex.initialPage.items.filterIsInstance<StreamInfoItem>().filter(::isShort).map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }
                pool2.invokeAll(related + searches).flatMap { it.get() }.filter(::fresh).shuffled().take(30)
            } finally {
                pool2.shutdown()
            }
            // Your channels and new creators, taking turns.
            val blend = mutableListOf<Video>()
            val m = mine.iterator(); val d = discover.iterator()
            while (m.hasNext() || d.hasNext()) {
                if (m.hasNext()) blend += m.next()
                if (d.hasNext()) blend += d.next()
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                val known = reels.map { it.url }.toSet()
                val add = clean(blend).filter { it.url !in known }
                if (reels.isEmpty()) {
                    loading.visibility = View.GONE
                    if (add.isEmpty()) {
                        toast("No reels found. Try again later.")
                        finish()
                        return@runOnUiThread
                    }
                    reels.addAll(spread(add.shuffled(), emptyList()))
                    index = 0
                    play()
                    return@runOnUiThread
                }
                // Reshuffle everything after the (already buffered) next reel together with the new ones.
                val keep = minOf(index + 2, reels.size)
                val rest = reels.subList(keep, reels.size).toList() + add
                while (reels.size > keep) reels.removeAt(reels.size - 1)
                reels.addAll(spread(rest.shuffled(), reels.takeLast(3)))
                prefetchAhead()
            }
        }
    }

    private fun creator(v: Video) = v.uploaderUrl ?: v.uploader ?: v.url

    /**
     * Random order with variety: at most 3 reels per creator, and never the same creator
     * within 3 reels of each other (when there's enough choice).
     */
    private fun spread(list: List<Video>, before: List<Video>): List<Video> {
        val perCreator = HashMap<String, Int>()
        val pool = list.filter { v ->
            val n = perCreator.getOrDefault(creator(v), 0)
            perCreator[creator(v)] = n + 1
            n < 3
        }.toMutableList()
        val out = mutableListOf<Video>()
        while (pool.isNotEmpty()) {
            val recent = (before + out).takeLast(3).map(::creator).toSet()
            val i = pool.indexOfFirst { creator(it) !in recent }.takeIf { it >= 0 } ?: 0
            out += pool.removeAt(i)
        }
        return out
    }

    private fun next() {
        if (index + 1 >= reels.size) {
            toast("That's all for now")
            return
        }
        index++
        if (preIndex == index && pre.playbackState != Player.STATE_IDLE) {
            loadToken++ // cancel any slower load still running
            val old = player
            player = pre
            pre = old
            old.stop()
            preIndex = -1
            playerView.player = player
            player.playWhenReady = true
            showMeta(reels[index])
            loading.visibility = if (player.playbackState == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
            prefetchAhead()
        } else play()
    }

    private fun previous() {
        if (index == 0) return
        index--
        play()
    }

    /** Fills in the real channel link once the reel's details are known (search results often lack it). */
    private fun withChannel(video: Video): Video {
        val info = infos[video.url] ?: return video
        val url = info.uploaderUrl?.takeIf { it.isNotEmpty() } ?: return video
        val fixed = video.copy(uploaderUrl = url, uploader = video.uploader ?: info.uploaderName)
        val i = reels.indexOf(video)
        if (i >= 0) reels[i] = fixed
        return fixed
    }

    private fun showMeta(video0: Video) {
        val video = withChannel(video0)
        hideInfoNow() // title + Subscribe stay hidden until you pause
        title.text = video.title
        channel.text = video.uploader ?: ""
        renderSubscribe(video)
        Library.addToHistory(this, video)
    }

    private fun play() {
        val video = reels[index]
        showMeta(video)
        player.stop()
        if (preIndex == index) preIndex = -1
        val cached = infos[video.url]
        if (cached != null) {
            start(cached)
            return
        }
        loading.visibility = View.VISIBLE
        val token = ++loadToken
        thread {
            val info = runCatching { StreamInfo.getInfo(ServiceList.YouTube, video.url) }.getOrNull()
            runOnUiThread {
                if (isDestroyed || token != loadToken) return@runOnUiThread
                if (info == null) { next(); return@runOnUiThread }
                infos[video.url] = info
                start(info)
            }
        }
    }

    private fun start(info: StreamInfo) {
        val source = buildSource(info) ?: run { next(); return }
        renderSubscribe(withChannel(reels[index]))
        player.setMediaSource(source)
        player.prepare()
        player.playWhenReady = true
        prefetchAhead()
    }

    /** Looks up the next two reels in the background and pre-buffers the very next one. */
    private fun prefetchAhead() {
        for (i in index + 1..index + 2) {
            val v = reels.getOrNull(i) ?: continue
            if (v.url in infos || !fetching.add(v.url)) continue
            thread {
                val info = runCatching { StreamInfo.getInfo(ServiceList.YouTube, v.url) }.getOrNull()
                runOnUiThread {
                    fetching.remove(v.url)
                    if (isDestroyed || info == null) return@runOnUiThread
                    infos[v.url] = info
                    prepareNext()
                }
            }
        }
        prepareNext()
    }

    private fun prepareNext() {
        val i = index + 1
        if (preIndex == i) return
        val info = reels.getOrNull(i)?.let { infos[it.url] } ?: return
        val source = buildSource(info) ?: return
        pre.stop()
        pre.setMediaSource(source)
        pre.playWhenReady = false
        pre.prepare()
        preIndex = i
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
            .filter { it.height <= 720 } // reels are small on screen; 720p starts much faster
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
        pre.release()
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()
}
