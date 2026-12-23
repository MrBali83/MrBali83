package com.mbplayer.app

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Bundle
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.ProgressBar
import coil.load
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
    companion object {
        // The feed is kept between visits (stream links stay valid for a while), so Reels opens instantly.
        private val keptReels = mutableListOf<Video>()
        private val keptInfos = HashMap<String, StreamInfo>()
        private var keptIndex = -1
        private var keptAt = 0L
        private const val KEEP_MS = 20 * 60_000L
        /** A Shorts link to show first (shared link, pasted link or tapped Short). */
        const val EXTRA_SHORT = "short_url"
        private var warming = false

        /** Called from the home screen: finds the first reels before you open the tab. */
        fun warm(context: android.content.Context) {
            if (warming || YtLimit.blocked() || (keptReels.isNotEmpty() && System.currentTimeMillis() - keptAt < KEEP_MS)) return
            warming = true
            thread {
                runCatching {
                    val ex = ServiceList.YouTube.getSearchExtractor("#shorts")
                    ex.fetchPage()
                    val list = ex.initialPage.items.filterIsInstance<StreamInfoItem>()
                        .filter { it.isShortFormContent || it.url.contains("/shorts/") }.map { it.toVideo() }.shuffled()
                    val infos = list.take(2).mapNotNull { v ->
                        runCatching { v.url to StreamInfo.getInfo(ServiceList.YouTube, v.url) }.getOrNull()
                    }
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        if (keptReels.isEmpty() && list.isNotEmpty()) {
                            keptReels += list
                            keptInfos.putAll(infos)
                            keptIndex = -1
                            keptAt = System.currentTimeMillis()
                        }
                    }
                }
                warming = false
            }
        }
    }

    private lateinit var player: ExoPlayer
    /** Second player that already buffers the next reel, so swiping starts it instantly. */
    private lateinit var pre: ExoPlayer
    private var preIndex = -1
    /** Fourth player: the reel after next, also ready, so quick swipes don't wait. */
    private lateinit var pre2: ExoPlayer
    private var pre2Index = -1
    /** Third player that keeps the reel you just left, so swiping back is instant too. */
    private lateinit var back: ExoPlayer
    private var backIndex = -1
    private val infos = HashMap<String, StreamInfo>()
    private val fetching = HashSet<String>()

    /** "This video is not available" (made for kids, region, private…): YouTube won't hand it
     *  to other apps, so trying again never helps. Not a connection problem. */
    private fun isUnplayable(e: Throwable?) =
        e is org.schabi.newpipe.extractor.exceptions.ContentNotAvailableException && !YtLimit.isBotBlock(e)

    /** Takes a reel YouTube refuses out of the feed ahead, so swiping never lands on it. */
    private fun dropAhead(url: String) {
        val p = reels.indexOfFirst { it.url == url }
        if (p > index && p != preIndex && p != pre2Index) {
            reels.removeAt(p)
            if (p < pre2Index) { pre2.stop(); pre2Index = -1 }
        }
    }
    private lateinit var playerView: PlayerView
    private lateinit var loading: ProgressBar
    private lateinit var thumb: android.widget.ImageView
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
        thumb = findViewById(R.id.reelThumb)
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
        back = newPlayer()
        pre2 = newPlayer()
        assignRoles()
        playerView.player = player
        playerView.useController = false
        playerView.keepScreenOn = true
        setUpGestures()
        loadReels()
    }

    // The visible reel always loads first; the ready-next and swipe-back reels only use spare bandwidth.
    private val priorities = androidx.media3.common.PriorityTaskManager()
    private var thumbToken = 0

    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
    private fun assignRoles() {
        player.setPriority(C.PRIORITY_PLAYBACK)
        pre.setPriority(C.PRIORITY_PLAYBACK_PRELOAD)
        back.setPriority(C.PRIORITY_PLAYBACK_PRELOAD)
        pre2.setPriority(C.PRIORITY_PLAYBACK_PRELOAD)
    }

    private fun hideThumbSoon(p: Player, delay: Long) {
        val token = thumbToken
        thumb.postDelayed({ if (p === player && token == thumbToken) thumb.visibility = View.GONE }, delay)
    }

    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
    private fun newPlayer(): ExoPlayer = ExoPlayer.Builder(this)
        .setPriorityTaskManager(priorities)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true) // pauses for calls etc.
        // Start after half a second of video instead of 2.5 s.
        .setLoadControl(androidx.media3.exoplayer.DefaultLoadControl.Builder()
            .setBufferDurationsMs(5_000, 20_000, 300, 800).build())
        .build().also { p ->
            p.repeatMode = Player.REPEAT_MODE_ONE
            p.addListener(object : Player.Listener {
                // Spinner only while the visible reel is actually waiting for data.
                override fun onRenderedFirstFrame() {
                    if (p === player) thumb.visibility = View.GONE
                }
                override fun onIsPlayingChanged(isPlaying: Boolean) {
                    // Swapped-in players may already have their first frame: hide the picture shortly after.
                    if (p === player && isPlaying) hideThumbSoon(p, 250)
                }
                override fun onPlaybackStateChanged(state: Int) {
                    if (p === player) loading.visibility = if (state == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
                    if (p === player && state == Player.STATE_READY && p.playWhenReady)
                        hideThumbSoon(p, 150)
                }
                override fun onPlayerError(error: PlaybackException) {
                    if (p !== player) {
                        when (p) { pre -> preIndex = -1; pre2 -> pre2Index = -1; else -> backIndex = -1 }
                        return
                    }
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
        var fast = false
        val ff = findViewById<TextView>(R.id.reelFf)
        val half = 38 * density
        fun placeFf(e: MotionEvent) {
            ff.translationX = e.x - half
            ff.translationY = e.y - half
        }
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true
            // Hold = 2x speed until you let go, like in the normal player.
            override fun onLongPress(e: MotionEvent) {
                if (dragging || !player.isPlaying) return
                fast = true
                player.setPlaybackSpeed(2f)
                placeFf(e)
                ff.visibility = View.VISIBLE
            }
            // Tap reacts instantly (no double-tap wait): pause shows title + Subscribe, play hides them.
            override fun onSingleTapUp(e: MotionEvent): Boolean {
                if (dragging) return false
                player.playWhenReady = !player.playWhenReady
                if (player.playWhenReady) hideInfoNow() else showInfo(stay = true)
                return true
            }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                if (fast) return false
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
            if (fast) {
                when (event.actionMasked) {
                    MotionEvent.ACTION_MOVE -> placeFf(event)
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        fast = false
                        player.setPlaybackSpeed(1f)
                        ff.visibility = View.GONE
                    }
                }
                return@setOnTouchListener true
            }
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = event.rawX; downY = event.rawY; dragging = false }
                MotionEvent.ACTION_MOVE -> if (kotlin.math.abs(dy) > 12 * density && kotlin.math.abs(dy) > kotlin.math.abs(event.rawX - downX)) {
                    dragging = true
                    playerView.translationY = dy * 0.5f
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    val dx = event.rawX - downX
                    if (event.actionMasked == MotionEvent.ACTION_UP && !dragging &&
                        dx > 80 * density && dx > 1.5f * kotlin.math.abs(dy)) {
                        goToTab(RESULT_FIRST_USER) // swipe right → Home
                        return@setOnTouchListener true
                    }
                    if (event.actionMasked == MotionEvent.ACTION_UP && !dragging &&
                        -dx > 80 * density && -dx > 1.5f * kotlin.math.abs(dy)) {
                        goToTab(RESULT_FIRST_USER + 1) // swipe left → Subs
                        return@setOnTouchListener true
                    }
                    if (!flung && dragging && kotlin.math.abs(dy) > 60 * density) swipe(dy < 0)
                    else if (!flung) playerView.animate().translationY(0f).setDuration(120).start()
                }
            }
            true
        }
    }

    private var swiping = false

    /** Quick slide out, switch reel, slide back in. */
    @Suppress("DEPRECATION")
    private fun goToTab(result: Int) {
        setResult(result)
        finish()
        if (result == RESULT_FIRST_USER) overridePendingTransition(android.R.anim.slide_in_left, android.R.anim.slide_out_right)
        else overridePendingTransition(0, 0)
    }

    private fun swipe(up: Boolean) {
        if (swiping) return
        if (up && index + 1 >= reels.size) { next(); playerView.animate().translationY(0f).setDuration(120).start(); return }
        if (!up && index == 0) { playerView.animate().translationY(0f).setDuration(120).start(); return }
        swiping = true
        val h = playerView.height.toFloat()
        playerView.animate().translationY(if (up) -h * 0.35f else h * 0.35f).setDuration(90).withEndAction {
            if (up) next() else previous()
            playerView.translationY = if (up) h * 0.35f else -h * 0.35f
            thumb.translationY = playerView.translationY
            thumb.animate().translationY(0f).setDuration(120).start()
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
    // Endless feed: each round adds popular Shorts (paged search, rotating topics), Shorts from a few
    // of your channels (rotating through all of them) and new creators similar to what you watched.
    private val seen = HashSet<String>()
    private var loadingMore = false
    private var waitingForMore = false
    private var emptyRounds = 0
    private val subQueue = ArrayDeque<Channel>()
    private var searchEx: org.schabi.newpipe.extractor.search.SearchExtractor? = null
    private var searchNext: org.schabi.newpipe.extractor.Page? = null
    private var topic = 0
    private val topics = listOf("#shorts", "funny #shorts", "satisfying #shorts", "amazing #shorts",
        "music #shorts", "travel #shorts", "food #shorts", "sports #shorts", "animals #shorts", "viral #shorts")

    private fun idOf(v: Video) = YoutubeLink.parse(v.url)?.id ?: v.url
    /** Real Shorts only (not regular videos that happen to be short). */
    private fun isShort(i: StreamInfoItem) = i.isShortFormContent || i.url.contains("/shorts/")

    /** Shorts are portrait; a landscape stream means a regular video slipped in. */
    private fun isVertical(info: StreamInfo): Boolean {
        val v = (info.videoOnlyStreams + info.videoStreams).firstOrNull { it.width > 0 && it.height > 0 } ?: return true
        return v.height >= v.width
    }

    /** Next page of the popular-Shorts search; moves on to another topic when one runs out. */
    private fun searchMore(): List<Video> {
        val ex = searchEx
        val next = searchNext
        val page = if (ex != null && next != null && org.schabi.newpipe.extractor.Page.isValid(next)) {
            ex.getPage(next)
        } else {
            val fresh = ServiceList.YouTube.getSearchExtractor(topics[topic++ % topics.size])
            fresh.fetchPage()
            searchEx = fresh
            fresh.initialPage
        }
        searchNext = page.nextPage
        return page.items.filterIsInstance<StreamInfoItem>().filter(::isShort).map { it.toVideo() }
    }

    private fun loadReels() {
        val fresh = System.currentTimeMillis() - keptAt < KEEP_MS
        val shared = intent.getStringExtra(EXTRA_SHORT)?.let { YoutubeLink.parse(it.replace(Regex("\\s"), "")) }
        if (shared != null) {
            // Opened from a Shorts link: that Short first, then the endless feed continues.
            loading.visibility = View.VISIBLE
            val url = "https://www.youtube.com/shorts/${shared.id}"
            thread {
                val info = runCatching { StreamInfo.getInfo(ServiceList.YouTube, url) }.getOrNull()
                runOnUiThread {
                    if (isDestroyed) return@runOnUiThread
                    if (info != null) {
                        infos[url] = info
                        reels += Video(url, info.name, info.uploaderName,
                            info.thumbnails.maxByOrNull { it.height }?.url, info.duration, uploaderUrl = info.uploaderUrl)
                        seen += shared.id
                        if (fresh) {
                            reels += keptReels.drop(keptIndex + 1).filter { seen.add(idOf(it)) }
                            infos.putAll(keptInfos)
                        }
                        index = 0
                        play()
                    } else toast("Couldn't open that Short, showing Reels")
                    fetchMore()
                }
            }
            return
        }
        if (fresh && keptIndex + 1 < keptReels.size) {
            // Pick up where you left off (with the next reel), instantly.
            reels += keptReels
            infos.putAll(keptInfos)
            reels.forEach { seen.add(idOf(it)) }
            index = keptIndex + 1
            play()
            if (reels.size - index < 8) fetchMore()
            return
        }
        keptReels.clear(); keptInfos.clear(); keptIndex = -1
        fetchMore()
    }

    private fun fetchMore() {
        if (loadingMore || isDestroyed) return
        if (YtLimit.blocked()) {
            if (reels.isEmpty() || waitingForMore) {
                waitingForMore = false
                loading.visibility = View.GONE
                Toast.makeText(this, YtLimit.MESSAGE, Toast.LENGTH_LONG).show()
            }
            return
        }
        loadingMore = true
        val first = reels.isEmpty()
        if (first) loading.visibility = View.VISIBLE
        if (subQueue.isEmpty()) subQueue.addAll(Library.subscriptions(this).shuffled())
        val subs = List(minOf(3, subQueue.size)) { subQueue.removeFirst() }
        // Reels you just watched seed "similar" picks (their details are already loaded).
        val seeds = reels.subList(maxOf(0, index - 3), minOf(reels.size, index + 1)).mapNotNull { infos[it.url] }
        val ctx = this
        fun fresh(v: Video) = v.uploaderUrl.isNullOrEmpty() || !Library.isSubscribed(ctx, v.uploaderUrl, v.uploader)
        thread {
            // Popular first, so the very first reel starts fast.
            val popular = runCatching { searchMore() }.getOrDefault(emptyList()).shuffled()
            if (first && popular.isNotEmpty()) runOnUiThread { if (!isDestroyed) add(popular) }
            val pool = Executors.newFixedThreadPool(5)
            val mine: List<Video>
            val discover: List<Video>
            try {
                val mineF = subs.map { ch ->
                    pool.submit(Callable {
                        runCatching {
                            val info = ChannelInfo.getInfo(ServiceList.YouTube, ch.url)
                            val tab = info.tabs.firstOrNull { ChannelTabs.SHORTS in it.contentFilters }
                                ?: return@runCatching emptyList<Video>()
                            ChannelTabInfo.getInfo(ServiceList.YouTube, tab).relatedItems
                                .filterIsInstance<StreamInfoItem>().shuffled().take(6).map { it.toVideo() }
                                .map { v -> v.copy(uploaderUrl = ch.url, uploader = v.uploader ?: ch.name) }
                        }.getOrDefault(emptyList())
                    })
                }
                val searchF = subs.take(1).map { ch ->
                    pool.submit(Callable {
                        runCatching {
                            val ex = ServiceList.YouTube.getSearchExtractor("${ch.name} #shorts")
                            ex.fetchPage()
                            ex.initialPage.items.filterIsInstance<StreamInfoItem>().filter(::isShort).map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    })
                }
                mine = mineF.flatMap { it.get() }.shuffled()
                val related = seeds.flatMap { info ->
                    info.relatedItems.filterIsInstance<StreamInfoItem>().filter(::isShort).map { it.toVideo() }
                }
                discover = (related + searchF.flatMap { it.get() }).filter(::fresh).shuffled().take(20)
            } finally {
                pool.shutdown()
            }
            // Your channels, new creators and popular ones, taking turns.
            val blend = mutableListOf<Video>()
            val lists = listOf(mine.iterator(), discover.iterator(), (if (first) emptyList() else popular).iterator())
            while (lists.any { it.hasNext() }) lists.forEach { if (it.hasNext()) blend += it.next() }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loadingMore = false
                val added = add(blend)
                if (reels.isEmpty()) {
                    if (++emptyRounds < 3) { fetchMore(); return@runOnUiThread }
                    loading.visibility = View.GONE
                    toast("No reels found. Try again later.")
                    finish()
                    return@runOnUiThread
                }
                emptyRounds = if (added > 0) 0 else emptyRounds + 1
                if (reels.size - index < 8 && emptyRounds < 5) fetchMore()
                else if (waitingForMore && emptyRounds >= 5) {
                    waitingForMore = false
                    emptyRounds = 0
                    loading.visibility = View.GONE
                    toast("No more reels right now. Swipe again in a moment.")
                }
            }
        }
    }

    /** Adds new reels (never one already in the feed) in a varied order; returns how many were added. */
    private fun add(list: List<Video>): Int {
        val add = list.distinctBy(::idOf).filterNot { Library.isHidden(this, it) }.filter { seen.add(idOf(it)) }
        if (add.isEmpty()) return 0
        val wasEmpty = reels.isEmpty()
        reels.addAll(spread(add.shuffled(), reels.takeLast(3)))
        if (wasEmpty) {
            index = 0
            play()
        } else if (waitingForMore) {
            waitingForMore = false
            next()
        } else prefetchAhead()
        return add.size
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
            waitingForMore = true
            loading.visibility = View.VISIBLE
            fetchMore()
            return
        }
        if (reels.size - index < 8) fetchMore()
        index++
        if (preIndex == index && pre.playbackState != Player.STATE_IDLE) {
            loadToken++ // cancel any slower load still running
            val old = player
            old.playWhenReady = false
            val spare = back
            spare.stop()
            back = old // keep the reel you just left ready for a swipe back
            backIndex = index - 1
            player = pre
            pre = spare
            preIndex = -1
            // The reel after next was already buffering: it becomes the ready "next" one.
            if (pre2Index == index + 1) {
                val t = pre; pre = pre2; pre2 = t
                preIndex = pre2Index; pre2Index = -1
            }
            playerView.player = player
            assignRoles()
            player.playWhenReady = true
            showMeta(reels[index])
            loading.visibility = if (player.playbackState == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
            prefetchAhead()
        } else play()
    }

    private fun previous() {
        if (index == 0) return
        index--
        if (backIndex == index && back.playbackState != Player.STATE_IDLE) {
            loadToken++
            val old = player
            old.playWhenReady = false
            old.seekTo(0)
            // The old "next" reel is now the one after next; the old after-next player is freed.
            val spare = pre2
            spare.stop()
            if (preIndex == index + 2) { pre2 = pre; pre2Index = preIndex } else { pre.stop(); pre2 = pre; pre2Index = -1 }
            pre = old // the reel you came from is now the ready "next" one
            preIndex = index + 1
            player = back
            back = spare
            backIndex = -1
            playerView.player = player
            assignRoles()
            player.seekTo(0)
            player.playWhenReady = true
            showMeta(reels[index])
            loading.visibility = if (player.playbackState == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
        } else play()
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
        // Portrait cover for Shorts (the normal thumbnail is landscape and looks zoomed/blurry).
        thumbToken++
        val fallback = infos[video0.url]?.thumbnails?.maxByOrNull { it.height }?.url ?: video.thumb
        val id = YoutubeLink.parse(video0.url)?.id
        if (id != null) thumb.load("https://i.ytimg.com/vi/$id/oar2.jpg") {
            listener(onError = { _, _ -> thumb.load(fallback) })
        } else thumb.load(fallback)
        thumb.visibility = View.VISIBLE
        channel.text = video.uploader ?: ""
        renderSubscribe(video)
        Library.addToHistory(this, video)
        ErrorLog.count(this, "reels")
    }

    private fun play() {
        val video = reels[index]
        showMeta(video)
        player.stop()
        if (preIndex == index) preIndex = -1
        if (backIndex == index) backIndex = -1
        if (pre2Index <= index) pre2Index = -1
        val cached = infos[video.url]
        if (cached != null) {
            start(cached)
            return
        }
        loading.visibility = View.VISIBLE
        val token = ++loadToken
        thread {
            val result = runCatching { StreamInfo.getInfo(ServiceList.YouTube, video.url) }
            val info = result.getOrNull()
            runOnUiThread {
                if (isDestroyed || token != loadToken) return@runOnUiThread
                if (info == null && isUnplayable(result.exceptionOrNull())) {
                    // Skip quietly; it doesn't count as a loading failure.
                    ErrorLog.count(this, "reels_skipped")
                    next()
                    return@runOnUiThread
                }
                if (info == null) {
                    loading.visibility = View.GONE
                    ErrorLog.add(this, "Reels", result.exceptionOrNull(), video.url)
                    ErrorLog.count(this, if (YtLimit.isBotBlock(result.exceptionOrNull())) "bot" else "open_failed")
                    if (YtLimit.isBotBlock(result.exceptionOrNull())) {
                        // Don't keep trying reel after reel: that only makes the block last longer.
                        YtLimit.noteBlock()
                        Toast.makeText(this, YtLimit.MESSAGE, Toast.LENGTH_LONG).show()
                        return@runOnUiThread
                    }
                    if (++failures >= 3) {
                        failures = 0
                        toast("Reels can't load right now. Try again in a moment.")
                        return@runOnUiThread
                    }
                    next()
                    return@runOnUiThread
                }
                failures = 0
                infos[video.url] = info
                start(info)
            }
        }
    }

    private fun start(info: StreamInfo) {
        if (!isVertical(info)) { next(); return }
        val source = buildSource(info) ?: run { next(); return }
        renderSubscribe(withChannel(reels[index]))
        player.setMediaSource(source)
        player.prepare()
        player.playWhenReady = true
        prefetchAhead()
    }

    /** Looks up the next two reels in the background and pre-buffers the very next one. */
    // One lookup at a time: many parallel requests make YouTube block the connection.
    private val lookups = Executors.newSingleThreadExecutor()
    private var failures = 0

    private fun prefetchAhead() {
        if (YtLimit.blocked()) { prepareNext(); prepareSecond(); return }
        for (i in index + 1..index + 4) {
            val v = reels.getOrNull(i) ?: continue
            if (v.url in infos || !fetching.add(v.url)) continue
            if (lookups.isShutdown) return
            lookups.execute {
                val result = runCatching { StreamInfo.getInfo(ServiceList.YouTube, v.url) }
                if (YtLimit.isBotBlock(result.exceptionOrNull())) YtLimit.noteBlock()
                val info = result.getOrNull()
                runOnUiThread {
                    fetching.remove(v.url)
                    if (!isDestroyed && info == null && isUnplayable(result.exceptionOrNull())) {
                        ErrorLog.count(this, "reels_skipped")
                        dropAhead(v.url)
                        prefetchAhead() // keep 3 playable reels looked up ahead
                        return@runOnUiThread
                    }
                    if (isDestroyed || info == null) return@runOnUiThread
                    infos[v.url] = info
                    prepareNext(); prepareSecond()
                }
            }
        }
        prepareNext(); prepareSecond()
    }

    private fun prepareNext() {
        val i = index + 1
        if (preIndex == i) return
        val info = reels.getOrNull(i)?.let { infos[it.url] } ?: return
        if (!isVertical(info)) return
        val source = buildSource(info) ?: return
        pre.stop()
        pre.setMediaSource(source)
        pre.playWhenReady = false
        pre.prepare()
        preIndex = i
    }

    /** Also buffers the reel after next (only spare bandwidth, see assignRoles). */
    private fun prepareSecond() {
        val i = index + 2
        if (preIndex != index + 1 || pre2Index == i) return
        val info = reels.getOrNull(i)?.let { infos[it.url] } ?: return
        if (!isVertical(info)) return
        val source = buildSource(info) ?: return
        pre2.stop()
        pre2.setMediaSource(source)
        pre2.playWhenReady = false
        pre2.prepare()
        pre2Index = i
    }

    private fun renderSubscribe(video: Video) {
        findViewById<TextView>(R.id.reelNope).setOnClickListener {
            Library.notInterested(this, video.url, video.uploaderUrl, video.uploader)
            toast("Not interested: you'll see less like this")
            // Drop that channel's upcoming reels too, then move on.
            val ahead = reels.subList(index + 1, reels.size)
            val keep = ahead.filterNot { Library.isHidden(this, it) }
            if (keep.size != ahead.size) {
                ahead.clear(); ahead.addAll(keep)
                preIndex = -1
                pre2Index = -1
                prefetchAhead()
            }
            next()
        }
        findViewById<TextView>(R.id.reelShare).setOnClickListener {
            shareVideo(this, "https://www.youtube.com/shorts/" + (YoutubeLink.parse(video.url)?.id ?: ""), video.title)
        }
        val url = video.uploaderUrl
        if (url.isNullOrEmpty()) { subscribe.visibility = View.GONE; return }
        fun render(on: Boolean) {
            subscribe.text = if (on) "Subscribed" else "Subscribe"
            subscribe.setBackgroundColor(if (on) 0xCC272727.toInt() else 0xFFE53935.toInt())
        }
        render(Library.isSubscribed(this, url, video.uploader))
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
        // Several qualities up to 720p ("720p" = the short side, so 720x1280 for a Short): the player
        // starts on a small one for a near-instant first frame, then steps up as data arrives.
        val videos = info.videoOnlyStreams
            .filter { usable(it) && it.itagItem != null && it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("avc1") == true }
            .filter { minOf(it.width, it.height).let { side -> side in 1..720 } || (it.width <= 0 && it.height <= 1280) }
            .distinctBy { maxOf(it.width, it.height) }
            .sortedByDescending { maxOf(it.width, it.height) }
        val audio = info.audioStreams
            .filter { usable(it) && it.format == MediaFormat.M4A && it.itagItem != null }
            .filter { it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL }
            .maxByOrNull { it.averageBitrate }
        if (videos.isNotEmpty() && audio != null) {
            runCatching { return dash(info, videos, audio) }
            runCatching { return dash(info, videos.take(1), audio) }
        }
        val muxed = info.videoStreams.filter { usable(it) && it.format == MediaFormat.MPEG_4 }.maxByOrNull { it.height }
            ?: return null
        return ProgressiveMediaSource.Factory(source(false)).createMediaSource(MediaItem.fromUri(muxed.content))
    }

    private fun dash(info: StreamInfo, videos: List<Stream>, audio: Stream): MediaSource {
        fun manifest(s: Stream) = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(
            YoutubeProgressiveDashManifestCreator.fromProgressiveStreamingUrl(s.content, s.itagItem!!, info.duration)
                .byteInputStream()
        )
        val doc = manifest(videos.first())
        val videoSet = doc.getElementsByTagName("AdaptationSet").item(0) as Element
        // Extra qualities go into the same set, so the player can switch between them.
        videos.drop(1).forEach { v ->
            val rep = manifest(v).getElementsByTagName("Representation").item(0) ?: return@forEach
            videoSet.appendChild(doc.importNode(rep, true))
        }
        val audioSet = doc.importNode(manifest(audio).getElementsByTagName("AdaptationSet").item(0), true) as Element
        audioSet.setAttribute("id", "1")
        doc.getElementsByTagName("Period").item(0).appendChild(audioSet)
        val out = StringWriter()
        TransformerFactory.newInstance().newTransformer().transform(DOMSource(doc), StreamResult(out))
        val first = videos.first()
        val parsed = DashManifestParser().parse(Uri.parse(first.content), out.toString().byteInputStream())
        return DashMediaSource.Factory(source(true)).createMediaSource(parsed, MediaItem.fromUri(first.content))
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
        back.playWhenReady = false
    }

    override fun onDestroy() {
        super.onDestroy()
        player.release()
        pre.release()
        back.release()
        pre2.release()
        lookups.shutdownNow()
        // Keep the feed for next time (only what's ahead plus a little history).
        if (reels.isNotEmpty()) {
            val from = maxOf(0, index - 5)
            keptReels.clear(); keptReels += reels.subList(from, reels.size)
            keptInfos.clear()
            keptReels.forEach { v -> infos[v.url]?.let { keptInfos[v.url] = it } }
            keptIndex = index - from
            keptAt = System.currentTimeMillis()
        }
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()
}
