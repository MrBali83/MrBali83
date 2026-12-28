package com.mbplayer.app

import android.annotation.SuppressLint
import android.content.ComponentName
import android.app.PictureInPictureParams
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.os.Build
import android.util.Rational
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.widget.ImageView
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
import androidx.media3.common.ForwardingPlayer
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
import org.schabi.newpipe.extractor.exceptions.AgeRestrictedContentException
import org.schabi.newpipe.extractor.exceptions.ContentNotAvailableException
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.services.youtube.dashmanifestcreators.YoutubeProgressiveDashManifestCreator
import org.schabi.newpipe.extractor.stream.AudioTrackType
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.Stream
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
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
        private const val MATCH = android.view.ViewGroup.LayoutParams.MATCH_PARENT
        private const val WRAP = android.view.ViewGroup.LayoutParams.WRAP_CONTENT
        const val EXTRA_PLAYLIST = "playlist"
        const val KEY_SPONSORBLOCK = "sponsorblock"
        private const val KEY_SUBS = "subs_lang"
        private const val KEY_AUDIO_LANG = "audio_lang"
        const val ACTION_RESUME = "com.mbplayer.app.RESUME"
        const val PIP_ACTION = "com.mbplayer.app.PIP_ACTION"
        /** The video playing now, so the notification can reopen it after ⬆ closed the screen. */
        var lastUrl: String? = null

        /** ✕ in the notification: close the player screen or floating window too. */
        fun closeFromNotification() {
            owner?.finishAndRemoveTask()
        }
        private const val PREFS = "settings"
        private const val KEY_QUALITY = "quality_height"
        private const val SEEK_MS = 15_000L
        private val POST_BODY = byteArrayOf(0x78, 0)

        /** The screen currently controlling the shared player. Older ones step aside. */
        private var owner: PlayerActivity? = null
    }

    private lateinit var player: ExoPlayer
    private lateinit var playerView: PlayerView
    private lateinit var hint: TextView
    private lateinit var ffHint: TextView
    private var fastForwarding = false
    private var normalSpeed = 1f
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var info: StreamInfo? = null
    private var fallback: MediaSource? = null
    private var requestNumber = 0L

    private val isTablet get() = resources.configuration.smallestScreenWidthDp >= 600
    private var tabletFullscreen = false
    private var decoderCap = Int.MAX_VALUE

    private var videoUrl = ""

    /** Tapping a video below plays it right here at the top. */
    private val relatedAdapter = VideoAdapter { item -> playHere(item) }

    private fun playHere(item: Video) {
        val link = YoutubeLink.parse(item.url) ?: return
        if (link.url == videoUrl) return
        videoUrl = link.url
        playlistName = null
        info = null
        retries = 0
        loadVideo(0L)
        findViewById<androidx.recyclerview.widget.RecyclerView>(R.id.related).scrollToPosition(0)
    }
    // Endless list under the player: starts with this video's related videos, then keeps adding
    // videos related to the ones in the list as you scroll down.
    private val relatedList = mutableListOf<Video>()
    private val relatedSeen = HashSet<String>()
    private var relatedSeed = 0
    private var relatedLoading = false
    private var relatedToken = 0

    private fun resetRelated(items: List<Video>) {
        relatedToken++
        relatedLoading = false
        relatedList.clear()
        relatedSeen.clear()
        relatedSeed = 0
        YoutubeLink.parse(videoUrl)?.id?.let { relatedSeen += it }
        appendRelated(items)
        loadMoreRelated()
    }

    private fun appendRelated(items: List<Video>) {
        relatedList += items.filterNot { Library.isHidden(this, it) }
            .filter { relatedSeen.add(YoutubeLink.parse(it.url)?.id ?: it.url) }
        relatedAdapter.submit(relatedList.toList())
    }

    private fun loadMoreRelated() {
        if (relatedLoading || relatedSeed >= relatedList.size || YtLimit.blocked()) return
        relatedLoading = true
        val seed = relatedList[relatedSeed++]
        val token = relatedToken
        thread {
            val more = runCatching {
                StreamInfo.getInfo(ServiceList.YouTube, seed.url).relatedItems
                    .filterIsInstance<StreamInfoItem>().map { it.toVideo() }
            }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed || token != relatedToken) return@runOnUiThread
                relatedLoading = false
                appendRelated(more)
                if (more.isEmpty()) loadMoreRelated()
            }
        }
    }

    /** Set when started from a playlist: Next plays the following video in it. */
    private var playlistName: String? = null
    private var retries = 0

    private val errorListener = object : Player.Listener {
        override fun onPlayerError(error: PlaybackException) {
            if (owner !== this@PlayerActivity) return
            ErrorLog.count(this@PlayerActivity, "play_errors")
            ErrorLog.add(this@PlayerActivity, "Playback at ${player.currentPosition / 1000}s",
                "${error.errorCodeName}: ${ErrorLog.reason(error.cause ?: error)}", error.cause?.message, videoUrl)
            val position = player.currentPosition
            if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
                // Fell behind a live stream: jump back to live.
                player.seekToDefaultPosition()
                player.prepare()
                return
            }
            // Some devices (often tablets) can't decode high resolutions: step quality down.
            if (error.errorCode in 4000..4999 && decoderCap > 360) {
                decoderCap = when { decoderCap > 720 -> 720; decoderCap > 480 -> 480; else -> 360 }
                flash("Lowering quality to ${decoderCap}p")
                applyQuality()
                player.prepare()
                player.seekTo(position)
                return
            }
            val live = info?.streamType == org.schabi.newpipe.extractor.stream.StreamType.LIVE_STREAM
            if (live && retries >= 1) {
                // The live stream has ended (or keeps failing): carry on with the next video.
                flash("Live ended: next video")
                playRandomNext()
                return
            }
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
            } else if (info?.streamType == org.schabi.newpipe.extractor.stream.StreamType.LIVE_STREAM &&
                YoutubeLink.parse(videoUrl) != null
            ) {
                offerWebPlayer("This live stream stopped playing (${error.errorCodeName}).")
            } else {
                val code = (error.cause as? HttpDataSource.InvalidResponseCodeException)?.responseCode
                toast("Playback error: ${error.errorCodeName}" + (code?.let { " (HTTP $it)" } ?: ""))
            }
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (isPlaying) retries = 0
            // Screen stays on while a video plays; normal timeout when paused.
            if (owner === this@PlayerActivity) playerView.keepScreenOn = isPlaying
            if (owner === this@PlayerActivity) updatePip()
        }

        override fun onVideoSizeChanged(videoSize: androidx.media3.common.VideoSize) {
            if (owner === this@PlayerActivity) updatePip()
        }

        override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
            // A pause you didn't ask for (another app took the sound, headphones out…): note why.
            if (!playWhenReady && owner === this@PlayerActivity &&
                reason != Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST &&
                reason != Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM) {
                val why = when (reason) {
                    Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS -> "another app took the sound"
                    Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY -> "headphones/speaker disconnected"
                    Player.PLAY_WHEN_READY_CHANGE_REASON_REMOTE -> "paused from notification/lock screen"
                    else -> "system reason $reason"
                }
                ErrorLog.add(this@PlayerActivity, "Paused at ${player.currentPosition / 1000}s", "Paused: $why", video = videoUrl)
            }
        }

        override fun onPlaybackStateChanged(state: Int) {
            if (owner === this@PlayerActivity) {
                if (state == Player.STATE_READY && !startCounted && openedAt > 0) {
                    startCounted = true
                    handler.postDelayed({ if (owner === this@PlayerActivity) prepareNeighbours() }, 3000)
                    if (retries > 0) ErrorLog.count(this@PlayerActivity, "recovered")
                    ErrorLog.count(this@PlayerActivity, "started")
                    ErrorLog.count(this@PlayerActivity, "start_ms", android.os.SystemClock.elapsedRealtime() - openedAt)
                } else if (state == Player.STATE_BUFFERING && startCounted && player.playWhenReady) {
                    ErrorLog.count(this@PlayerActivity, "stalls")
                }
            }
            if (state == Player.STATE_ENDED && owner === this@PlayerActivity) {
                Library.savePosition(this@PlayerActivity, posUrl, 0, 0) // finished: start over next time
                posUrl = ""
                playRandomNext()
            }
        }
    }

    private var pickingNext = false
    private var autoNext = false       // the current video was chosen by ⏭ / end of video
    private var openedAt = 0L          // when this video was asked for (start-time stat)
    private var startCounted = false

    /** A video still loading after 8 s: note it, and once try again with fresh links on a new
     *  connection (YouTube sometimes serves one stream link very slowly; a new link is usually fine). */
    private val stuckCheck = Runnable {
        if (owner !== this || startCounted || openedAt == 0L || isFinishing) return@Runnable
        val state = when (player.playbackState) {
            Player.STATE_IDLE -> "idle"; Player.STATE_BUFFERING -> "buffering"
            Player.STATE_READY -> "ready"; else -> "ended"
        }
        val kind = info?.streamType?.name?.lowercase() ?: "no video info yet"
        val kbps = androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
            .getSingletonInstance(this).bitrateEstimate / 1000
        val retrying = retries == 0 && player.playbackState != Player.STATE_READY
        ErrorLog.add(this, "Slow start", "Still not playing after 8 s" + if (retrying) ": retried with fresh links" else "",
            "player=$state, type=$kind, measured speed ≈ $kbps kbit/s", video = videoUrl)
        ErrorLog.count(this, "stuck")
        if (retrying) {
            retries++
            loadVideo(player.currentPosition)
        }
    }

    /** Plays a random video from a subscribed channel (falls back to related videos). */
    private fun playRandomNext() {
        if (pickingNext) return
        // Came back with ⏮ earlier? ⏭ goes forward to the same videos again, like a browser.
        forwardStack.removeLastOrNull()?.let { url ->
            goingForward = true
            videoUrl = url
            info = null
            retries = 0
            autoNext = true
            loadVideo(0L)
            return
        }
        // Already picked (and looked up) while this video played: switch at once.
        val ready = preparedNext?.takeIf { preparedFor == loadedUrl && playlistName == null }
        if (ready != null) {
            preparedNext = null
            videoUrl = ready
            info = null
            retries = 0
            autoNext = true
            loadVideo(0L)
            return
        }
        playlistName?.let { name ->
            val list = Library.playlist(this, name)
            val currentId = YoutubeLink.parse(videoUrl)?.id
            val i = list.indexOfFirst { YoutubeLink.parse(it.url)?.id == currentId }
            val next = list.getOrNull(i + 1)?.let { YoutubeLink.parse(it.url) }
            if (next != null) {
                autoNext = true
                videoUrl = next.url
                info = null
                retries = 0
                loadVideo(0L)
                return
            }
            playlistName = null // end of playlist: continue with random picks
        }
        pickingNext = true
        val current = YoutubeLink.parse(videoUrl)?.id
        val recent = Library.history(this).take(50).mapNotNull { YoutubeLink.parse(it.url)?.id }.toSet()
        val subs = Library.subscriptions(this).shuffled()
        val related = info?.relatedItems?.filterIsInstance<StreamInfoItem>().orEmpty()
        thread {
            fun pick(items: List<StreamInfoItem>): String? {
                val ids = items.filter { YoutubeLink.parse(it.url)?.id != current }
                return (ids.filter { YoutubeLink.parse(it.url)?.id !in recent }.ifEmpty { ids }).randomOrNull()?.url
            }
            var next: String? = null
            for (ch in subs.take(3)) {
                next = runCatching {
                    val feed = ServiceList.YouTube.getFeedExtractor(ch.url)
                    feed.fetchPage()
                    pick(feed.initialPage.items.filterIsInstance<StreamInfoItem>())
                }.getOrNull()
                if (next != null) break
            }
            if (next == null) next = pick(related)
            runOnUiThread {
                pickingNext = false
                if (isDestroyed || owner !== this) return@runOnUiThread
                val link = next?.let { YoutubeLink.parse(it) }
                if (link == null) {
                    toast("No next video found")
                    return@runOnUiThread
                }
                videoUrl = link.url
                info = null
                retries = 0
                autoNext = true
                loadVideo(0L)
            }
        }
    }

    /** Lets the on-screen Next button trigger [playRandomNext]. */
    private fun withRandomNext(base: Player): Player = object : ForwardingPlayer(base) {
        private val added = listOf(Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
            Player.COMMAND_SEEK_TO_PREVIOUS, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM)

        override fun getAvailableCommands(): Player.Commands =
            super.getAvailableCommands().buildUpon().addAll(*added.toIntArray()).build()

        override fun isCommandAvailable(command: Int) = command in added || super.isCommandAvailable(command)

        override fun hasNextMediaItem() = true
        override fun seekToNext() = playRandomNext()
        override fun seekToNextMediaItem() = playRandomNext()
        override fun hasPreviousMediaItem() = true
        override fun seekToPrevious() = playPrevious()
        override fun seekToPreviousMediaItem() = playPrevious()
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
            // Swap in a fresh link for the same stream if the old one expired.
            spec.uri.getQueryParameter("itag")?.let { itag -> freshLinks[itag]?.let { url = it } }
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
    /** Live segments must be fetched as-is (no extra parameters). */
    private val liveDataSource by lazy {
        androidx.media3.datasource.DefaultHttpDataSource.Factory()
            .setUserAgent(USER_AGENT)
            .setAllowCrossProtocolRedirects(true)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_player)

        shortsLink(intent)?.let { openInReels(it); finish(); return }
        val resumeUrl = lastUrl.takeIf {
            intent.action == ACTION_RESUME && PlayerHolder.get(this).mediaItemCount > 0
        }
        val link = linkFrom(intent) ?: resumeUrl?.let { YoutubeLink.parse(it) }
        if (link == null) {
            // A shared channel link: open the channel page instead.
            ChannelActivity.channelLink(intent.dataString ?: intent.getStringExtra(Intent.EXTRA_TEXT))?.let {
                startActivity(Intent(this, ChannelActivity::class.java).putExtra(ChannelActivity.EXTRA_URL, it))
                finish()
                return
            }
            // Notification tapped after the player screen was closed: nothing to show.
            if (intent.action != ACTION_RESUME) toast("Not a YouTube video link")
            finish()
            return
        }
        videoUrl = link.url
        playlistName = intent.getStringExtra(EXTRA_PLAYLIST)
        val previous = owner
        owner = this
        previous?.finish()

        player = PlayerHolder.get(this)
        PlayerHolder.onNext = { if (owner === this) playRandomNext() }
        PlayerHolder.onPrevious = { if (owner === this) playPrevious() }
        androidx.core.content.ContextCompat.registerReceiver(this, pipReceiver,
            android.content.IntentFilter(PIP_ACTION), androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED)
        player.addListener(errorListener)
        player.addAnalyticsListener(dropListener)
        playerView = findViewById(R.id.playerView)
        playerView.player = withRandomNext(player)
        playerView.keepScreenOn = player.isPlaying
        playerView.controllerShowTimeoutMs = 1000 // controls hide after 1 s (default 5 s); title follows 1 s later
        playerView.controllerAutoShow = false // don't pop the controls up while a video loads; tap shows them
        hint = findViewById(R.id.hint)
        ffHint = findViewById(R.id.ffHint)
        // Take over the player's gear button: Quality + Playback speed.
        playerView.findViewById<View>(androidx.media3.ui.R.id.exo_settings)?.setOnClickListener { showSettings() }
        playerView.setFullscreenButtonClickListener { fullscreen ->
            if (isTablet) {
                tabletFullscreen = fullscreen
                updatePanel(resources.configuration)
            } else {
                requestedOrientation = if (fullscreen) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                else ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            }
        }
        setUpGestures()
        findViewById<androidx.recyclerview.widget.RecyclerView>(R.id.related).apply {
            useVideoGrid()
            adapter = relatedAdapter
            setHasFixedSize(true)
            addOnScrollListener(object : androidx.recyclerview.widget.RecyclerView.OnScrollListener() {
                override fun onScrolled(rv: androidx.recyclerview.widget.RecyclerView, dx: Int, dy: Int) {
                    val lm = rv.layoutManager as androidx.recyclerview.widget.LinearLayoutManager
                    if (dy > 0 && lm.findLastVisibleItemPosition() >= relatedList.size - 6) loadMoreRelated()
                }
            })
        }
        updatePanel(resources.configuration)
        onBackPressedDispatcher.addCallback(this, backToList)
        setUpTopBar()
        Prefs.listeners += prefsChanged

        // Connecting starts the background service (media notification, background play).
        controllerFuture = MediaController.Builder(
            this, SessionToken(this, ComponentName(this, PlaybackService::class.java))
        ).buildAsync()

        if (resumeUrl != null) {
            // Back from the notification: the video keeps playing as it is; only the screen's
            // details are loaded again (no reload, no pause).
            resuming = true
            if (C.TRACK_TYPE_VIDEO in player.trackSelectionParameters.disabledTrackTypes) applyQuality()
        }
        if (resumeUrl != null) posUrl = resumeUrl
        handler.postDelayed(posSaver, 5000)
        loadVideo(if (resumeUrl != null) player.currentPosition else link.startMs)
    }

    /** Shorts links open in Reels (full-screen, swipe for more). */
    private fun shortsLink(intent: Intent): String? {
        if (intent.action == ACTION_RESUME) return null
        return (intent.getStringExtra(EXTRA_URL) ?: intent.dataString ?: intent.getStringExtra(Intent.EXTRA_TEXT))
            ?.takeIf { it.contains("/shorts/") && YoutubeLink.parse(it) != null }
    }

    /** A Short, or any upright (portrait) video, whatever its length. Landscape videos stay here. */
    private fun isVerticalShort(i: StreamInfo): Boolean {
        if (i.streamType == org.schabi.newpipe.extractor.stream.StreamType.LIVE_STREAM) return false
        if (i.isShortFormContent) return true
        // Some streams report no width; the itag details usually still have it.
        fun size(v: org.schabi.newpipe.extractor.stream.VideoStream): Pair<Int, Int> {
            val w = v.width.takeIf { it > 0 } ?: v.itagItem?.width ?: 0
            val h = v.height.takeIf { it > 0 } ?: v.itagItem?.height ?: 0
            return w to h
        }
        val sized = (i.videoOnlyStreams + i.videoStreams).map(::size).filter { it.first > 0 && it.second > 0 }
        if (sized.isEmpty()) return false
        val portrait = sized.count { it.first < it.second }
        return portrait * 2 > sized.size // most renditions are taller than wide
    }

    private fun openInReels(link: String) {
        startActivity(Intent(this, ReelsActivity::class.java).putExtra(ReelsActivity.EXTRA_SHORT, link))
    }

    private fun linkFrom(intent: Intent): YoutubeLink? {
        if (intent.action == ACTION_RESUME) return null
        val raw = intent.getStringExtra(EXTRA_URL)
            ?: intent.dataString
            ?: intent.getStringExtra(Intent.EXTRA_TEXT)
        return raw?.let { YoutubeLink.parse(it) }
    }

    /** Single player screen: new links (WhatsApp, search, notification) arrive here. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        shortsLink(intent)?.let { openInReels(it); return }
        val link = linkFrom(intent) ?: return // ACTION_RESUME: just come to the front
        if (link.url == videoUrl && info != null) return
        videoUrl = link.url
        playlistName = intent.getStringExtra(EXTRA_PLAYLIST)
        info = null
        retries = 0
        loadVideo(link.startMs)
    }

    // ---- Floating mini-player (picture-in-picture) ----

    private var leftPip = false

    private fun pipParams(): PictureInPictureParams? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
        val size = player.videoSize
        val ratio = if (size.width > 0 && size.height > 0)
            Rational(size.width, size.height).coerceIn(Rational(100, 239), Rational(239, 100))
        else Rational(16, 9)
        val builder = PictureInPictureParams.Builder().setAspectRatio(ratio).setActions(pipActions())
        // Swipe up (Home) = sound keeps playing in the notification, no floating window.
        // Only going to the list from inside the player shrinks it into the window.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) builder.setAutoEnterEnabled(pipOnLeave && player.isPlaying)
        return builder.build()
    }

    // Floating window buttons: ⬆ = keep playing in the notification only, ⏯, ⏭ = next video.
    // (The window's own ✕ closes the player.)
    private val pipReceiver = object : android.content.BroadcastReceiver() {
        override fun onReceive(context: android.content.Context, intent: Intent) {
            if (owner !== this@PlayerActivity) return
            when (intent.getIntExtra("action", 0)) {
                1 -> toNotification()
                2 -> if (player.isPlaying) player.pause() else player.play()
                3 -> playRandomNext()
            }
        }
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.O)
    private fun pipActions(): List<android.app.RemoteAction> {
        fun action(code: Int, icon: Int, label: String) = android.app.RemoteAction(
            android.graphics.drawable.Icon.createWithResource(this, icon), label, label,
            android.app.PendingIntent.getBroadcast(this, code,
                Intent(PIP_ACTION).setPackage(packageName).putExtra("action", code),
                android.app.PendingIntent.FLAG_IMMUTABLE or android.app.PendingIntent.FLAG_UPDATE_CURRENT))
        val playing = ::player.isInitialized && player.isPlaying
        return listOf(
            action(1, R.drawable.ic_pip_up, "Play in notification"),
            if (playing) action(2, R.drawable.ic_pip_pause, "Pause") else action(2, R.drawable.ic_pip_play, "Play"),
            action(3, R.drawable.ic_pip_next, "Next video"),
        )
    }

    /** Closes the floating window but keeps the sound going, controlled from the notification. */
    private var keepPlaying = false
    private var resuming = false

    // A short network hiccup is retried quietly (up to 10 times) while the 5-minute buffer keeps
    // playing, instead of stopping and reloading the video.
    //
    // YouTube's stream links for other apps often stop working after about the first minute of
    // video (HTTP 403). The player loads ahead, so it meets this early but only noticed it when
    // playback reached the 1-minute mark, then stopped to reload. Now the first 403 quietly
    // fetches fresh links in the background and the next try uses them: no stop.
    private val retryPolicy = object : androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy(20) {
        override fun getRetryDelayMsFor(
            info: androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy.LoadErrorInfo
        ): Long {
            val code = (info.exception as? HttpDataSource.InvalidResponseCodeException)?.responseCode
            if (code == 403 || code == 410) {
                // Up to ~40 s of quiet retries (the buffer covers it), fetching fresh links again
                // if the failing stream still has none.
                if (info.errorCount > 20) return C.TIME_UNSET
                val itag = info.loadEventInfo.dataSpec.uri.getQueryParameter("itag")
                // First refusal: fetch fresh links straight away and retry quickly.
                refreshLinks(force = info.errorCount == 1 || (itag != null && !freshLinks.containsKey(itag)))
                return if (info.errorCount <= 2) 1_000L else 2_000L
            }
            return super.getRetryDelayMsFor(info)
        }

        // Don't drop the quality/stream for an expired link: just retry it with a fresh one.
        override fun getFallbackSelectionFor(
            options: androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy.FallbackOptions,
            info: androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy.LoadErrorInfo
        ): androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy.FallbackSelection? {
            val code = (info.exception as? HttpDataSource.InvalidResponseCodeException)?.responseCode
            return if (code == 403 || code == 410) null else super.getFallbackSelectionFor(options, info)
        }
    }

    /** Fresh stream links by itag, used in place of expired ones (see [retryPolicy]). */
    private val freshLinks = java.util.concurrent.ConcurrentHashMap<String, String>()
    @Volatile private var refreshing = false
    @Volatile private var lastRefresh = 0L

    private fun refreshLinks(force: Boolean = false) {
        val now = android.os.SystemClock.elapsedRealtime()
        if (refreshing || now - lastRefresh < (if (force) 6_000 else 20_000)) return
        refreshing = true
        lastRefresh = now
        val url = videoUrl
        thread {
            runCatching {
                val fresh = StreamInfo.getInfo(ServiceList.YouTube, url)
                if (url == videoUrl) {
                    // Several languages share one itag: keep only the language that is playing.
                    val audio = fresh.audioStreams.filter { it.audioTrackId == playingAudioTrack }
                    (fresh.videoOnlyStreams + audio + fresh.videoStreams).forEach { st ->
                        val itag = st.itagItem?.id ?: return@forEach
                        if (st.isUrl) freshLinks[itag.toString()] = st.content
                    }
                }
            }
            refreshing = false
        }
    }

    // In the background only the sound matters: the video drops to its lowest quality shortly
    // after leaving (saves data, no gap), and comes back to full quality when you return.
    private val toAudioOnly = Runnable {
        val pip = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInPictureInPictureMode
        if (backgrounded && !pip && owner === this && !isFinishing) VideoCap.set(1)
    }
    private var wasLive = false
    private fun toNotification() {
        keepPlaying = true
        // Hide the window but keep this screen (so ⏭ in the notification still works).
        if (!moveTaskToBack(true)) finishAndRemoveTask()
    }

    private fun updatePip() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) {
            runCatching { setPictureInPictureParams(pipParams()!!) }
        }
    }

    /** Swipe down on the video: floating window if supported, otherwise keep playing in background. */
    /** Search and tabs above the video: the video shrinks to the floating window and the list opens. */
    private fun setUpTopBar() {
        mapOf(R.id.pTabHome to "HOME", R.id.pTabReels to "REELS", R.id.pTabSubs to "SUBS",
            R.id.pTabHistory to "HISTORY", R.id.pTabSaved to "SAVED"
        ).forEach { (id, name) -> findViewById<View>(id).setOnClickListener { goToList(name, null) } }
        // Settings opens right here over the video; the video keeps playing full size.
        findViewById<View>(R.id.pTabSettings).setOnClickListener { settingsMenu.show() }
        val searchBox = findViewById<android.widget.AutoCompleteTextView>(R.id.playerSearch)
        // Slim while the video plays; grows smoothly to full size when you tap it.
        searchBox.setOnFocusChangeListener { v, focused ->
            val d = resources.displayMetrics.density
            val from = v.layoutParams.height
            val to = ((if (focused) 44 else 34) * d).toInt()
            android.animation.ValueAnimator.ofInt(from, to).apply {
                duration = 160
                addUpdateListener { a -> v.layoutParams = v.layoutParams.also { it.height = a.animatedValue as Int } }
                start()
            }
            (v as TextView).textSize = if (focused) 16f else 14f
        }
        SearchSuggest.attach(searchBox) { q ->
            getSystemService(android.view.inputmethod.InputMethodManager::class.java)
                .hideSoftInputFromWindow(searchBox.windowToken, 0)
            searchBox.setText("")
            searchBox.clearFocus()
            goToList(null, q)
        }
        searchBox.setOnEditorActionListener { v, actionId, _ ->
            if (actionId != android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH) return@setOnEditorActionListener false
            val q = v.text.toString().trim()
            if (q.isEmpty()) return@setOnEditorActionListener true
            getSystemService(android.view.inputmethod.InputMethodManager::class.java)
                .hideSoftInputFromWindow(v.windowToken, 0)
            v.text = ""
            v.clearFocus()
            goToList(null, q)
            true
        }
    }

    /** ⚙ Settings sheets, shared with the list screen. Link setup needs the list screen. */
    private val settingsMenu = SettingsMenu(
        this,
        onLinkSetup = { goToList("LINKSETUP", null) },
        onResetGrid = { findViewById<androidx.recyclerview.widget.RecyclerView>(R.id.related).useVideoGrid() },
    )

    /** Leaving now should shrink to the floating window (set only when going to the list in-app). */
    private var pipOnLeave = false

    private fun goToList(tab: String?, query: String?) {
        MainActivity.pendingTab = tab
        MainActivity.pendingQuery = query
        playingBeforePip = player.playWhenReady
        pipOnLeave = true
        // Open the list first; leaving this screen then shrinks the video into the floating
        // window the same way the Home button does (asking for the window first sometimes made
        // the phone/tablet drop the list).
        updatePip()
        openList()
    }

    private fun openList(attempt: Int = 0) {
        val asked = android.os.SystemClock.uptimeMillis()
        startActivity(Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        // Some phones drop the launch while the floating window animates: if the list hasn't
        // come up (or hasn't picked up the tab/search yet), try again.
        if (attempt < 2) handler.postDelayed({
            val stillPending = MainActivity.pendingTab != null || MainActivity.pendingQuery != null
            if (!isDestroyed && (MainActivity.resumedAt < asked || stillPending)) openList(attempt + 1)
        }, 900)
    }

    /** Was the video playing when it was shrunk? Then it must keep playing in the small window. */
    private var playingBeforePip = false
    private val keepPlayingInPip = Runnable {
        if (inPip && playingBeforePip && owner === this && !player.playWhenReady) {
            ErrorLog.add(this, "Floating window", "Paused while shrinking: resumed automatically", video = videoUrl)
            player.play()
        }
    }

    private fun minimize() {
        playingBeforePip = player.playWhenReady
        val pip = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE) &&
            runCatching { enterPictureInPictureMode(pipParams()!!) }.getOrDefault(false)
        if (!pip) { moveTaskToBack(true); return }
        // Show only the floating window: send the app list behind it to the home screen.
        runCatching {
            startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    /** Home button while playing = shrink into a floating window. */
    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (::player.isInitialized && owner === this) playingBeforePip = player.playWhenReady
        if (pipOnLeave && Build.VERSION.SDK_INT in Build.VERSION_CODES.O until Build.VERSION_CODES.S && player.isPlaying &&
            packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
        ) {
            runCatching { enterPictureInPictureMode(pipParams()!!) }
        }
    }

    override fun onPictureInPictureModeChanged(isInPip: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPip, newConfig)
        playerView.useController = !isInPip
        playerView.hideController()
        if (!isInPip) leftPip = true
        // Closed with the window's ✕ after the screen was already stopped (Samsung's order of events).
        if (!isInPip && !lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.STARTED) &&
            !keepPlaying && !isFinishing) {
            if (owner === this) {
                player.stop()
                player.clearMediaItems()
            }
            finish()
            return
        }
        inPip = isInPip
        if (isInPip) {
            // Some phones pause the video while it shrinks: carry on playing (checked twice,
            // because the pause can arrive just after the window appears).
            handler.post(keepPlayingInPip)
            handler.postDelayed(keepPlayingInPip, 700)
        }
        resetZoom()
        VideoCap.set(if (isInPip) 480 else Int.MAX_VALUE) // small window: no need for more than 480p
        if (isInPip) backToList.isEnabled = true
        updatePanel(newConfig)
    }

    override fun onResume() {
        super.onResume()
        leftPip = false
        if (pipOnLeave) { pipOnLeave = false; updatePip() }
    }

    /**
     * In the background (not the floating window) nothing shows the picture, so only the
     * sound is played: far less work for older tablets and no stutter while using other apps.
     */
    private var audioOnly = false
    private var backgrounded = false
    private var inPip = false

    /**
     * After the floating window the app list was sent to the background, so a plain Back
     * would leave the app. Close the video and bring the list back instead.
     */
    private val backToList = object : androidx.activity.OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            finish()
            startActivity(Intent(this@PlayerActivity, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
    }

    override fun onStart() {
        super.onStart()
        backgrounded = false
        handler.removeCallbacks(toAudioOnly)
        if (owner === this || owner == null) VideoCap.set(if (inPip) 480 else Int.MAX_VALUE)
        keepPlaying = false
        if (audioOnly && ::player.isInitialized && owner === this) {
            audioOnly = false
            applyQuality()
        }
    }

    /** Auto quality steps down if the device keeps dropping frames (busy older tablets). */
    private var lastDropTime = 0L
    private val dropListener = object : androidx.media3.exoplayer.analytics.AnalyticsListener {
        override fun onDroppedVideoFrames(
            eventTime: androidx.media3.exoplayer.analytics.AnalyticsListener.EventTime, droppedFrames: Int, elapsedMs: Long
        ) {
            if (owner !== this@PlayerActivity || audioOnly || inPip || prefs.getInt(KEY_QUALITY, 0) != 0) return
            val now = android.os.SystemClock.elapsedRealtime()
            val current = player.videoSize.height.takeIf { it > 0 } ?: return
            if (now - lastDropTime < 20_000 && current > 360) {
                decoderCap = when { current > 720 -> 720; current > 480 -> 480; else -> 360 }
                flash("Lowering quality to ${decoderCap}p for smooth playback")
                applyQuality()
                lastDropTime = 0L
            } else lastDropTime = now
        }
    }

    override fun onStop() {
        super.onStop()
        savePos()
        val pip = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInPictureInPictureMode
        // Playing on in the background (Home / ⬆): video is switched off a moment later.
        if (::player.isInitialized && owner === this && !isFinishing && (keepPlaying || (!pip && !leftPip))) {
            backgrounded = true
            handler.removeCallbacks(toAudioOnly)
            handler.postDelayed(toAudioOnly, 1500)
        }
        // The floating window was closed with its ✕: stop the player.
        if (leftPip && !isChangingConfigurations && !keepPlaying) {
            leftPip = false
            if (owner === this) {
                player.stop()
                player.clearMediaItems()
            }
            finish()
        }
    }

    /** Videos watched before this one (⏮ goes back through them). */
    private val backStack = ArrayDeque<String>()
    private var loadedUrl = ""
    private var goingBack = false
    private var goingForward = false
    /** Videos you went back from with ⏮ (⏭ returns to them). */
    private val forwardStack = ArrayDeque<String>()

    /** The next video, picked and looked up in the background while this one plays. */
    private var preparedNext: String? = null
    private var preparedFor = ""

    // Looked-up videos live in InfoCache (app-wide, kept an hour), so ⏮/⏭ and re-opens skip YouTube's wait.
    private fun cachedInfo(url: String): StreamInfo? = InfoCache.cached(url)
    private val prefetcher = java.util.concurrent.Executors.newSingleThreadExecutor()
    private fun prefetch(url: String) {
        if (cachedInfo(url) != null || prefetcher.isShutdown) return
        prefetcher.execute {
            runCatching { StreamInfo.getInfo(ServiceList.YouTube, url) }.getOrNull()?.let { InfoCache.put(url, it) }
        }
    }

    /** While a video plays: get the ⏭ and ⏮ videos ready so switching is instant. */
    private fun prepareNeighbours() {
        backStack.lastOrNull()?.let { prefetch(it) }
        forwardStack.lastOrNull()?.let { prefetch(it); return }
        if (playlistName != null || (preparedNext != null && preparedFor == loadedUrl)) return
        val forUrl = loadedUrl
        val current = YoutubeLink.parse(forUrl)?.id
        val recent = Library.history(this).take(50).mapNotNull { YoutubeLink.parse(it.url)?.id }.toSet()
        val subs = Library.subscriptions(this).shuffled()
        val related = info?.relatedItems?.filterIsInstance<StreamInfoItem>().orEmpty()
        if (prefetcher.isShutdown) return
        prefetcher.execute {
            fun pick(items: List<StreamInfoItem>): String? {
                val ids = items.filter { YoutubeLink.parse(it.url)?.id != current }
                return (ids.filter { YoutubeLink.parse(it.url)?.id !in recent }.ifEmpty { ids }).randomOrNull()?.url
            }
            var next: String? = null
            for (ch in subs.take(3)) {
                next = runCatching {
                    val feed = ServiceList.YouTube.getFeedExtractor(ch.url)
                    feed.fetchPage()
                    pick(feed.initialPage.items.filterIsInstance<StreamInfoItem>())
                }.getOrNull()
                if (next != null) break
            }
            if (next == null) next = pick(related)
            val link = next?.let { YoutubeLink.parse(it) } ?: return@execute
            runCatching { StreamInfo.getInfo(ServiceList.YouTube, link.url) }.getOrNull()?.let { InfoCache.put(link.url, it) }
            runOnUiThread { if (loadedUrl == forUrl) { preparedNext = link.url; preparedFor = forUrl } }
        }
    }

    /** ⏮: back to the video you watched before; at the first one, back to its start. */
    private fun playPrevious() {
        val prev = backStack.removeLastOrNull()
        if (prev == null) { player.seekTo(0); return }
        forwardStack.addLast(loadedUrl)
        goingBack = true
        videoUrl = prev
        playlistName = null
        info = null
        retries = 0
        loadVideo(0L)
    }

    private fun loadVideo(position: Long) {
        if (loadedUrl.isNotEmpty() && loadedUrl != videoUrl) {
            // A video you picked yourself starts a new path: the old "forward" videos are dropped.
            if (!goingBack && !goingForward) forwardStack.clear()
            if (!goingBack) {
                backStack.remove(loadedUrl)
                backStack.addLast(loadedUrl)
                while (backStack.size > 50) backStack.removeFirst()
            }
        }
        goingBack = false
        goingForward = false
        loadedUrl = videoUrl
        freshLinks.clear() // links are per video
        if (!resuming) resetZoom()
        val loading = findViewById<ProgressBar>(R.id.loading)
        loading.visibility = if (resuming) View.GONE else View.VISIBLE
        lastUrl = videoUrl
        val firstLoad = info == null
        val auto = autoNext // picked automatically? (read once; the next load is yours again)
        autoNext = false
        if (!resuming && retries == 0) {
            openedAt = android.os.SystemClock.elapsedRealtime(); startCounted = false; ErrorLog.count(this, "opened")
            handler.removeCallbacks(stuckCheck)
            handler.postDelayed(stuckCheck, 8_000)
        }
        thread {
            val infoStart = android.os.SystemClock.elapsedRealtime()
            // Uses the lookup started at the tap (or a recent one); a retry needs fresh links, so it asks YouTube again.
            val result = runCatching { InfoCache.get(videoUrl, fresh = retries > 0) }
            if (result.isSuccess && !resuming && retries == 0) {
                ErrorLog.count(this, "info_n")
                ErrorLog.count(this, "info_ms", android.os.SystemClock.elapsedRealtime() - infoStart)
            }
            // Build the stream (DASH manifest XML work) here, off the screen thread, so the
            // video starts loading the moment the info arrives.
            val built = if (resuming) null else result.getOrNull()?.let { runCatching { buildSource(it) }.getOrNull() }
            runOnUiThread {
                if (isDestroyed || owner !== this) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess {
                    // Only for a video you opened yourself: an automatic "next" (end of video, lock
                    // screen ⏭) must never leave the player, it would close it in the background.
                    if (firstLoad && !resuming && !auto && playlistName == null && isVerticalShort(it) &&
                        Prefs.on(this, Prefs.REELS_AUTO)) {
                        // Upright short video: play it as a Reel (full screen, swipe for more).
                        openInReels("https://www.youtube.com/shorts/" + (YoutubeLink.parse(videoUrl)?.id ?: ""))
                        if (owner === this || owner == null) { player.stop(); player.clearMediaItems() }
                        finish()
                        return@runOnUiThread
                    }
                    info = it
                    wasLive = it.streamType == org.schabi.newpipe.extractor.stream.StreamType.LIVE_STREAM
                    // Start the video first; the screen (title, list, thumbnails) fills in after.
                    if (resuming) resuming = false else play(position, built)
                    if (firstLoad) showInfo(it)
                    setUpDownloads(it)
                    resetRelated(it.relatedItems.filterIsInstance<StreamInfoItem>().map { r -> r.toVideo() })
                    loadSponsorSegments()
                    setUpSeekPreview(it)
                }.onFailure { e ->
                    handler.removeCallbacks(stuckCheck) // it failed: not a "slow start"
                    ErrorLog.add(this, "Opening video", e, videoUrl)
                    ErrorLog.count(this, when {
                        YtLimit.isBotBlock(e) -> "bot"
                        e is org.schabi.newpipe.extractor.exceptions.GeographicRestrictionException -> "country_blocked"
                        isClaimBlock(e) -> "claim_blocked"
                        else -> "open_failed"
                    })
                    if (resuming) { resuming = false; return@onFailure } // still playing fine
                    if (wasLive) {
                        // A live that just ended often can't be loaded again: go to the next video.
                        wasLive = false
                        playRandomNext()
                        return@onFailure
                    }
                    val bot = YtLimit.isBotBlock(e)
                    if (bot) YtLimit.noteBlock()
                    val refused = e.message?.contains("UNPLAYABLE") == true
                    val refusedId = YoutubeLink.parse(videoUrl)?.id
                    if (e is org.schabi.newpipe.extractor.exceptions.GeographicRestrictionException) {
                        // The owner blocked it in your country: trying again can't help.
                        blocked("Not available in your country",
                            "The owner of this video has blocked it in your country, so YouTube won't play it here. " +
                                "Trying again won't help. YouTube's own player usually shows the same block.", refusedId)
                    } else if (isClaimBlock(e)) {
                        // Taken down over a copyright claim: no player (not even YouTube's) can show it.
                        blocked("Blocked by a copyright claim",
                            (e.message?.substringAfter("\"", "")?.substringBeforeLast("\"")?.takeIf { it.isNotBlank() }
                                ?: "YouTube blocked this video because of a copyright claim.") +
                                "\n\nNo player can show it, YouTube's own app included.", null)
                    } else if (refused && refusedId != null) {
                        // YouTube refuses this video to non-YouTube apps (typically "made for kids"
                        // videos): play it straight away in YouTube's own player, laid out like ours.
                        startActivity(Intent(this, WebPlayerActivity::class.java).putExtra(WebPlayerActivity.EXTRA_ID, refusedId))
                        finish()
                    } else if (!bot && retries == 0) {
                        // Often a one-off hiccup: try once more natively before anything else.
                        retries++
                        loading.visibility = View.VISIBLE
                        handler.postDelayed({ if (!isDestroyed) loadVideo(position) }, 1500)
                    } else offerWebPlayer(
                        if (bot) "YouTube is limiting this connection for a few minutes."
                        else e.message?.take(160) ?: "Unknown error"
                    )
                }
            }
        }
    }

    private fun showInfo(info: StreamInfo) {
        findViewById<TextView>(R.id.videoTitle).text = info.name
        val channelName = findViewById<TextView>(R.id.channelName)
        channelName.text = info.uploaderName?.let { "$it  ›" }
        channelName.setOnClickListener {
            val url = info.uploaderUrl ?: return@setOnClickListener
            startActivity(
                Intent(this, ChannelActivity::class.java)
                    .putExtra(ChannelActivity.EXTRA_URL, url)
                    .putExtra(ChannelActivity.EXTRA_NAME, info.uploaderName)
            )
        }
        Library.addToHistory(
            this,
            Video(info.url, info.name, info.uploaderName, info.thumbnails.maxByOrNull { it.height }?.url, info.duration,
                uploaderUrl = info.uploaderUrl)
        )
        findViewById<TextView>(R.id.save).apply {
            visibility = View.VISIBLE
            setOnClickListener { showSaveMenu() }
        }
        findViewById<TextView>(R.id.nope).apply {
            visibility = View.VISIBLE
            setOnClickListener {
                Library.notInterested(this@PlayerActivity, videoUrl, info.uploaderUrl, info.uploaderName)
                toast("Not interested: you'll see less like this")
                // Hide that channel below and play the next suggestion.
                relatedList.removeAll { Library.isHidden(this@PlayerActivity, it) }
                relatedAdapter.submit(relatedList.toList())
                relatedList.firstOrNull()?.let { next -> playHere(next) }
            }
        }
        findViewById<TextView>(R.id.share).setOnClickListener { shareVideo(this@PlayerActivity, videoUrl, info.name) }
        findViewById<TextView>(R.id.playOnTv).setOnClickListener { showTvMenu() }
        setUpLikes(info)
        applyInfoPrefs()
        val channelUrl = info.uploaderUrl ?: return
        val button = findViewById<TextView>(R.id.subscribe)
        fun render(subscribed: Boolean) {
            button.text = if (subscribed) "Subscribed" else "Subscribe"
            button.setBackgroundResource(if (subscribed) R.drawable.pill_subscribed else R.drawable.pill_subscribe)
        }
        render(Library.isSubscribed(this, channelUrl, info.uploaderName))
        button.visibility = View.VISIBLE
        button.setOnClickListener {
            render(Library.toggleSubscription(this, Channel(channelUrl, info.uploaderName ?: channelUrl)))
            relatedAdapter.notifyDataSetChanged() // cards of this channel below update too
        }
        // Subscribing from a card below updates this button too.
        relatedAdapter.onSubscribeChanged = { render(Library.isSubscribed(this, channelUrl, info.uploaderName)) }
    }

    // ---- Video information + 👍 👎 (Settings → Video Information / Like / Dislike / Share) ----
    private var likeCount = -1L
    private var dislikeCount = -1L

    /** Shows or hides the date, views, 👍, 👎 and ↗ as the switches in Settings say. */
    private fun applyInfoPrefs() {
        val info = info ?: return
        val meta = findViewById<TextView>(R.id.videoMeta)
        val date = runCatching { info.uploadDate?.offsetDateTime()?.toInstant()?.toEpochMilli() }.getOrNull() ?: 0L
        meta.text = listOfNotNull(
            if (Prefs.on(this, Prefs.SHOW_VIEWS) && info.viewCount >= 0) Prefs.shortCount(info.viewCount) + " views" else null,
            if (Prefs.on(this, Prefs.SHOW_DATE)) (Prefs.dateText(date) ?: info.textualUploadDate) else null,
        ).joinToString(" · ")
        fun show(id: Int, on: Boolean) { findViewById<View>(id).visibility = if (on) View.VISIBLE else View.GONE }
        show(R.id.like, Prefs.on(this, Prefs.LIKE))
        show(R.id.dislike, Prefs.on(this, Prefs.DISLIKE))
        show(R.id.share, Prefs.on(this, Prefs.SHARE))
        show(R.id.playOnTv, Prefs.on(this, Prefs.TV))
        show(R.id.nope, Prefs.on(this, Prefs.NOPE))
        renderLikes()
    }

    private fun renderLikes() {
        val url = videoUrl
        findViewById<TextView>(R.id.like).apply {
            text = "👍 " + Prefs.shortCount(likeCount)
            alpha = if (Library.isLiked(this@PlayerActivity, url)) 1f else 0.75f
            setTextColor(if (Library.isLiked(this@PlayerActivity, url)) 0xFF64B5F6.toInt() else 0xFFFFFFFF.toInt())
        }
        findViewById<TextView>(R.id.dislike).apply {
            text = "👎 " + Prefs.shortCount(dislikeCount)
            setTextColor(if (Library.isDisliked(this@PlayerActivity, url)) 0xFFE53935.toInt() else 0xFFFFFFFF.toInt())
        }
    }

    private fun setUpLikes(info: StreamInfo) {
        likeCount = info.likeCount
        dislikeCount = -1L
        val url = videoUrl
        findViewById<TextView>(R.id.like).setOnClickListener {
            if (Library.isLiked(this, url)) {
                Library.removeFromPlaylist(this, Library.LIKED, url)
                toast("Removed from Liked videos")
            } else {
                Library.addToPlaylist(this, Library.LIKED, Video(info.url, info.name, info.uploaderName,
                    info.thumbnails.maxByOrNull { it.height }?.url, info.duration, uploaderUrl = info.uploaderUrl))
                toast("👍 Saved to Liked videos (in Saved)")
            }
            renderLikes()
        }
        findViewById<TextView>(R.id.dislike).setOnClickListener {
            val now = Library.toggleDislike(this, url)
            toast(if (now) "👎 You won't see this video in suggestions" else "Dislike removed")
            renderLikes()
        }
        // Dislike counts come from the public Return YouTube Dislike service.
        val id = YoutubeLink.parse(url)?.id ?: return
        if (!Prefs.on(this, Prefs.DISLIKE)) return
        thread {
            val n = runCatching {
                OkDownloader.client.newCall(okhttp3.Request.Builder()
                    .url("https://returnyoutubedislikeapi.com/votes?videoId=$id").build()).execute().use { r ->
                    if (!r.isSuccessful) -1L else org.json.JSONObject(r.body!!.string()).optLong("dislikes", -1L)
                }
            }.getOrDefault(-1L)
            runOnUiThread { if (!isDestroyed && url == videoUrl) { dislikeCount = n; renderLikes() } }
        }
    }

    private val prefsChanged: () -> Unit = { applyInfoPrefs() }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        updatePanel(newConfig)
    }

    /** Landscape = video only, full screen. */
    private fun updatePanel(config: Configuration) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInPictureInPictureMode) {
            // Floating window: only the video, filling the whole window (tablets kept the
            // side-by-side layout here, so the video didn't fit until the window was enlarged).
            findViewById<View>(R.id.infoPanel).visibility = View.GONE
            findViewById<View>(R.id.playerTopBar).visibility = View.GONE
            findViewById<View>(R.id.related).visibility = View.GONE
            findViewById<android.widget.LinearLayout>(R.id.playerBody).orientation = android.widget.LinearLayout.VERTICAL
            val left = findViewById<View>(R.id.leftColumn)
            (left.layoutParams as android.widget.LinearLayout.LayoutParams).let {
                it.width = MATCH; it.height = 0; it.weight = 1f; left.layoutParams = it
            }
            val frame = findViewById<View>(R.id.videoFrame)
            (frame.layoutParams as android.widget.LinearLayout.LayoutParams).let {
                it.height = 0; it.weight = 1f; frame.layoutParams = it
            }
            return
        }
        val landscape = config.orientation == Configuration.ORIENTATION_LANDSCAPE
        // Phones: landscape = full screen. Tablets are landscape by default, so only the button does it.
        val full = if (isTablet) tabletFullscreen else landscape
        val panel = findViewById<View>(R.id.infoPanel)
        panel.animate().cancel()
        panel.alpha = 1f
        panel.visibility = if (full) View.GONE else View.VISIBLE
        findViewById<View>(R.id.playerTopBar).visibility = if (full) View.GONE else View.VISIBLE
        // Docked: video snaps to the top (16:9), the list of more videos scrolls underneath.
        // Turned tablets: smaller video on the left, the list in a column on the right.
        val side = !full && isTablet && landscape
        val metrics = resources.displayMetrics
        val body = findViewById<android.widget.LinearLayout>(R.id.playerBody)
        body.orientation = if (side) android.widget.LinearLayout.HORIZONTAL else android.widget.LinearLayout.VERTICAL
        val left = findViewById<View>(R.id.leftColumn)
        val leftLp = left.layoutParams as android.widget.LinearLayout.LayoutParams
        val leftWidth = (metrics.widthPixels * 0.62f).toInt()
        when {
            full -> { leftLp.width = MATCH; leftLp.height = 0; leftLp.weight = 1f }
            side -> { leftLp.width = leftWidth; leftLp.height = MATCH; leftLp.weight = 0f }
            else -> { leftLp.width = MATCH; leftLp.height = WRAP; leftLp.weight = 0f }
        }
        left.layoutParams = leftLp
        val frame = findViewById<View>(R.id.videoFrame)
        val lp = frame.layoutParams as android.widget.LinearLayout.LayoutParams
        when {
            full -> { lp.height = 0; lp.weight = 1f }
            side -> { lp.height = leftWidth * 9 / 16; lp.weight = 0f }
            else -> {
                lp.height = minOf(metrics.widthPixels * 9 / 16, (metrics.heightPixels * 0.55f).toInt()); lp.weight = 0f
            }
        }
        frame.layoutParams = lp
        val related = findViewById<androidx.recyclerview.widget.RecyclerView>(R.id.related)
        val rLp = related.layoutParams as android.widget.LinearLayout.LayoutParams
        if (side) { rLp.width = 0; rLp.height = MATCH } else { rLp.width = MATCH; rLp.height = 0 }
        rLp.weight = 1f
        related.layoutParams = rLp
        related.useVideoGrid(if (side) 1 else null)
        related.visibility = if (full) View.GONE else View.VISIBLE
        playerView.setFullscreenButtonState(full)
        val bars = WindowCompat.getInsetsController(window, window.decorView)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        // Tablets use the whole screen all the time (bars come back with a swipe).
        if (full || isTablet) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
    }

    private fun toggleFullscreen() {
        if (isTablet) {
            tabletFullscreen = !tabletFullscreen
            updatePanel(resources.configuration)
        } else {
            val landscape = resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
            requestedOrientation = if (landscape) ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            else ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        }
    }

    /** Double-tap right/left = +15 s / -15 s, middle = full screen. Hold = 2x speed until released. */
    @SuppressLint("ClickableViewAccessibility")
    private fun setUpGestures() {
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true

            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                playerView.performClick()
                return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
                if (zoom > 1f) { resetZoom(animate = true); return true } // zoomed in: back to normal
                // Middle of the video: full screen on/off.
                if (e.x > playerView.width / 3f && e.x < playerView.width * 2 / 3f) {
                    toggleFullscreen()
                    return true
                }
                val forward = e.x > playerView.width / 2f
                val target = player.currentPosition + if (forward) SEEK_MS else -SEEK_MS
                player.seekTo(target.coerceAtLeast(0L))
                placeHint(e)
                ffHint.text = if (forward) "▶▶\n+15s" else "◀◀\n-15s"
                ffHint.visibility = View.VISIBLE
                ffHint.removeCallbacks(hideFf)
                ffHint.postDelayed(hideFf, 700)
                return true
            }

            override fun onLongPress(e: MotionEvent) {
                if (!player.isPlaying || pinching || zoom > 1f) return
                normalSpeed = player.playbackParameters.speed
                player.setPlaybackSpeed(2f)
                fastForwarding = true
                ffHint.removeCallbacks(hideFf)
                placeHint(e)
                ffHint.text = "▶▶\n2x"
                ffHint.visibility = View.VISIBLE
            }
        })
        // Two-finger pinch zooms the picture (1x–4x), like a photo; drag to look around while zoomed.
        val scaler = android.view.ScaleGestureDetector(this, object : android.view.ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(d: android.view.ScaleGestureDetector): Boolean {
                pinching = true
                return true
            }
            override fun onScale(d: android.view.ScaleGestureDetector): Boolean {
                val surface = playerView.videoSurfaceView ?: return false
                val old = zoom
                zoom = (zoom * d.scaleFactor).coerceIn(1f, 4f)
                // Keep the spot between your fingers under your fingers.
                val fx = d.focusX - surface.width / 2f
                val fy = d.focusY - surface.height / 2f
                val k = zoom / old
                panTo(fx - (fx - surface.translationX) * k, fy - (fy - surface.translationY) * k)
                return true
            }
        })
        // Pull down anywhere on the video (also while loading) to shrink it into the floating window.
        val pullMin = 100 * resources.displayMetrics.density
        var downX = 0f
        var downY = 0f
        var lastX = 0f
        var lastY = 0f
        playerView.setOnTouchListener { _, event ->
            scaler.onTouchEvent(event)
            if (event.pointerCount == 1 && !pinching) detector.onTouchEvent(event)
            else if (event.actionMasked == MotionEvent.ACTION_POINTER_DOWN) {
                // A second finger: cancel any tap / long press the first finger started.
                detector.onTouchEvent(MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_CANCEL })
            }
            val dx = event.rawX - downX
            val dy = event.rawY - downY
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = event.rawX; downY = event.rawY; lastX = event.rawX; lastY = event.rawY }
                MotionEvent.ACTION_MOVE -> {
                    if (fastForwarding) placeHint(event)
                    else if (zoom > 1f && !pinching && event.pointerCount == 1) {
                        // Zoomed in: one finger moves around the picture.
                        val surface = playerView.videoSurfaceView
                        if (surface != null) panTo(surface.translationX + event.rawX - lastX, surface.translationY + event.rawY - lastY)
                    }
                    else if (!pinching && zoom == 1f && dy > 0 && dy > kotlin.math.abs(dx)) playerView.translationY = dy / 2
                    lastX = event.rawX; lastY = event.rawY
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    val pulled = event.actionMasked == MotionEvent.ACTION_UP && !fastForwarding &&
                        !pinching && zoom == 1f && dy > pullMin && dy > 1.5f * kotlin.math.abs(dx)
                    pinching = false
                    playerView.animate().translationY(0f).setDuration(150).start()
                    if (pulled) minimize()
                }
            }
            if (fastForwarding && (event.action == MotionEvent.ACTION_UP || event.action == MotionEvent.ACTION_CANCEL)) {
                fastForwarding = false
                player.setPlaybackSpeed(normalSpeed)
                ffHint.visibility = View.GONE
            }
            true
        }
    }

    // ---- Pinch zoom ----
    private var zoom = 1f
    private var pinching = false

    /** Moves the zoomed picture, never past its edges. */
    private fun panTo(x: Float, y: Float) {
        val surface = playerView.videoSurfaceView ?: return
        val maxX = surface.width * (zoom - 1f) / 2f
        val maxY = surface.height * (zoom - 1f) / 2f
        surface.scaleX = zoom
        surface.scaleY = zoom
        surface.translationX = x.coerceIn(-maxX, maxX)
        surface.translationY = y.coerceIn(-maxY, maxY)
    }

    private fun resetZoom(animate: Boolean = false) {
        zoom = 1f
        val surface = playerView.videoSurfaceView ?: return
        if (animate) surface.animate().scaleX(1f).scaleY(1f).translationX(0f).translationY(0f).setDuration(200).start()
        else { surface.scaleX = 1f; surface.scaleY = 1f; surface.translationX = 0f; surface.translationY = 0f }
    }

    private val hideHint = Runnable { hint.visibility = View.GONE }
    private val hideFf = Runnable { ffHint.visibility = View.GONE }

    /** Puts the round skip/2x indicator right under the finger. */
    private fun placeHint(e: MotionEvent) {
        ffHint.translationX = e.x - playerView.width / 2f
        ffHint.translationY = e.y + playerView.translationY - playerView.height / 2f
    }

    private fun flash(text: String) {
        hint.text = text
        hint.visibility = View.VISIBLE
        hint.removeCallbacks(hideHint)
        hint.postDelayed(hideHint, 700)
    }

    private val prefs get() = getSharedPreferences(PREFS, MODE_PRIVATE)

    /** MP4 video-only streams, best codec support first (H.264), highest first. */
    /**
     * Video-only streams per codec, each highest first: H.264 (up to 1080p, plays everywhere),
     * VP9 (1440p / 4K) and AV1 (often the only 8K option).
     */
    private fun videoSets(info: StreamInfo): List<List<VideoStream>> {
        val base = info.videoOnlyStreams.filter { usable(it) && it.itagItem != null }
        fun family(match: (VideoStream) -> Boolean) =
            base.filter(match).distinctBy { it.height }.sortedByDescending { it.height }
        val avc = family { it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("avc1") == true }
        val vp9 = family { it.format == MediaFormat.WEBM && it.codec?.startsWith("vp") == true }
        val av1 = family { it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("av01") == true }
        val all = listOf(avc, vp9, av1).filter { it.isNotEmpty() }
        // Older tablets can't decode every codec or size: only offer what this device can play.
        val playable = all.map { set -> set.filter { canDecode(it) } }.filter { it.isNotEmpty() }
        return playable.ifEmpty { all }
    }

    private val decoders = HashMap<String, List<androidx.media3.exoplayer.mediacodec.MediaCodecInfo>>()

    /** True when this device has a decoder for the stream's codec at its size. */
    private fun canDecode(s: VideoStream): Boolean {
        val codec = s.codec ?: return true
        val mime = when {
            codec.startsWith("avc1") -> androidx.media3.common.MimeTypes.VIDEO_H264
            codec.startsWith("vp9") || codec.startsWith("vp09") -> androidx.media3.common.MimeTypes.VIDEO_VP9
            codec.startsWith("av01") -> androidx.media3.common.MimeTypes.VIDEO_AV1
            else -> return true
        }
        val infos = decoders.getOrPut(mime) {
            runCatching { androidx.media3.exoplayer.mediacodec.MediaCodecUtil.getDecoderInfos(mime, false, false) }
                .getOrDefault(emptyList())
        }
        if (infos.isEmpty()) return mime == androidx.media3.common.MimeTypes.VIDEO_H264
        if (s.width <= 0 || s.height <= 0) return true
        return infos.any {
            it.isVideoSizeAndRateSupportedV21(s.width, s.height, androidx.media3.common.Format.NO_VALUE.toDouble())
        }
    }

    /** The codec set to play for a wanted height (0 = Auto, which uses H.264). */
    private fun videoChoices(info: StreamInfo, wanted: Int = prefs.getInt(KEY_QUALITY, 0)): List<VideoStream> {
        val sets = videoSets(info)
        if (sets.isEmpty()) return emptyList()
        if (wanted <= 0) return sets.first()
        return sets.firstOrNull { set -> set.any { it.height == wanted } }
            ?: sets.firstOrNull { set -> set.first().height >= wanted }
            ?: sets.maxBy { it.first().height }
    }

    private fun qualityLabel(h: Int) = when {
        h >= 4320 -> "${h}p (8K)"
        h >= 2160 -> "${h}p (4K)"
        h >= 1440 -> "${h}p (2K)"
        else -> "${h}p"
    }

    /** The player's gear button opens this menu. */
    private fun showSettings() {
        Sheet.show(this, null, listOf("Quality", "Playback speed", "Subtitles", "Audio language")) { which ->
            when (which) {
                0 -> showQualityPicker()
                1 -> showSpeedPicker()
                2 -> showSubtitlePicker()
                else -> showAudioPicker()
            }
        }
    }

    private fun showQualityPicker() {
        val sets = videoSets(info ?: return)
        val heights = listOf(0) + sets.flatten().map { it.height }.distinct().sortedDescending()
        if (heights.size == 1) {
            toast("Only one quality available for this video")
            return
        }
        // Speed dots: the player's own measure of your connection vs. what each quality needs.
        val speed = androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
            .getSingletonInstance(this).bitrateEstimate // bits per second
        fun needs(h: Int): Long {
            val real = sets.flatten().filter { it.height == h }.maxOfOrNull { it.bitrate.toLong() } ?: 0L
            if (real > 0) return real + 160_000 // + audio
            return when { // typical YouTube bitrates if YouTube didn't say
                h >= 4320 -> 40_000_000L; h >= 2160 -> 18_000_000L; h >= 1440 -> 9_000_000L
                h >= 1080 -> 4_500_000L; h >= 720 -> 2_500_000L; h >= 480 -> 1_200_000L; else -> 700_000L
            }
        }
        fun dot(h: Int) = when {
            speed >= needs(h) * 3 / 2 -> "🟢"
            speed >= needs(h) -> "🟡"
            else -> "🔴"
        }
        val labels = heights.map { if (it == 0) "Auto (follows your speed)" else "${dot(it)}  ${qualityLabel(it)}" }
        val title = "Quality · your speed ≈ " + String.format(java.util.Locale.US, "%.1f Mbit/s", speed / 1_000_000.0)
        val current = heights.indexOf(prefs.getInt(KEY_QUALITY, 0)).coerceAtLeast(0)
        Sheet.show(this, title, labels, current) { which ->
            val before = videoChoices(info!!)
            prefs.edit().putInt(KEY_QUALITY, heights[which]).apply()
            decoderCap = Int.MAX_VALUE
            // Switching codec (e.g. to VP9 for 4K) needs a new source; same codec just re-selects.
            if (videoChoices(info!!) != before) play(player.currentPosition) else applyQuality()
        }
    }

    private fun showSpeedPicker() {
        val speeds = floatArrayOf(0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f)
        val labels = speeds.map { if (it == 1f) "Normal" else "${it}x" }
        val current = speeds.indexOfFirst { it == player.playbackParameters.speed }
        Sheet.show(this, "Playback speed", labels, current) { which ->
            player.setPlaybackSpeed(speeds[which])
        }
    }

    /** Auto lets the player pick by connection speed; a fixed height pins it. Saved as default. */
    private fun applyQuality() {
        // Same quality in the floating window: switching tracks there made the sound pause.
        val cap = decoderCap
        val h = prefs.getInt(KEY_QUALITY, 0).let { if (it > 0) minOf(it, cap) else 0 }
        val params = player.trackSelectionParameters.buildUpon().clearVideoSizeConstraints()
            .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, audioOnly)
        if (h > 0) params.setMaxVideoSize(Int.MAX_VALUE, h).setMinVideoSize(0, h)
        else params.setMaxVideoSize(Int.MAX_VALUE, cap).setMinVideoSize(0, 0)
        player.trackSelectionParameters = params.build()
    }

    /** Native playback failed: say why, and let you choose (never switch to the web player silently). */
    /** Country block (the uploader's choice): say so plainly, offer YouTube's own player just in case. */
    /** 📺: Chromecast / Google TV / Android TV, smart TVs on the Wi-Fi (DLNA), or screen mirroring. */
    private fun showTvMenu() {
        val i = info ?: return
        val media = TvCast.mediaFor(i)
        val q = media?.label?.takeIf { it.isNotEmpty() }?.let { " · $it" } ?: ""
        fun noMedia() = toast("YouTube gives no TV-playable file for this video. Use screen mirroring.")
        val pausePhone = { runOnUiThread { player.pause(); toast("Playing on TV") } }
        val rows = mutableListOf<Sheet.Row>()
        if (TvCast.isCasting(this)) rows += Sheet.Row.Action("⏹ Stop playing on Chromecast / Google TV") { TvCast.stopChromecast(this) }
        TvCast.dlnaTv?.let { tv -> rows += Sheet.Row.Action("⏹ Stop playing on ${tv.name}") { TvCast.stopDlna() } }
        rows += Sheet.Row.Action("Chromecast / Google TV / Android TV$q") {
            if (media == null) noMedia() else TvCast.chromecast(this, media, player.currentPosition, pausePhone)
        }
        rows += Sheet.Row.Action("Smart TV on this Wi-Fi (Samsung, LG, Sony, Philips… DLNA)$q") {
            if (media == null) noMedia() else pickDlnaTv(media)
        }
        rows += Sheet.Row.Action("Mirror the screen (Smart View / Cast screen) · full quality") { TvCast.mirror(this) }
        Sheet.menu(this, "Play on TV (same Wi-Fi)", rows)
    }

    private fun pickDlnaTv(media: TvCast.Media) {
        toast("Looking for TVs on this Wi-Fi…")
        val position = player.currentPosition
        thread {
            val tvs = runCatching { TvCast.findTvs(this) }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                if (tvs.isEmpty()) {
                    toast("No smart TV found. Is the TV on and on the same Wi-Fi? Chromecast/Android TV: use the first option.")
                    return@runOnUiThread
                }
                Sheet.menu(this, "Choose a TV", tvs.map { tv ->
                    Sheet.Row.Action(tv.name) {
                        thread {
                            val error = TvCast.playOnTv(tv, media, position)
                            runOnUiThread {
                                if (error != null) toast("${tv.name}: $error")
                                else { player.pause(); toast("Playing on ${tv.name}") }
                            }
                        }
                    }
                })
            }
        }
    }

    private fun isClaimBlock(e: Throwable) =
        e.message?.let { it.contains("claimed content", true) || it.contains("copyright", true) } == true

    /** A video YouTube won't play here. OK takes you back to the video before (or out of the player). */
    private fun blocked(title: String, message: String, id: String?) {
        findViewById<View>(R.id.loading).visibility = View.GONE
        if (isFinishing || isDestroyed) return
        val dialog = androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(message)
            .setCancelable(false)
            .setPositiveButton("OK") { _, _ ->
                if (backStack.isEmpty()) finish()
                else { playPrevious(); forwardStack.removeLastOrNull() } // don't come back to the blocked one with ⏭
            }
        if (id != null) dialog.setNeutralButton("Try web player") { _, _ ->
            startActivity(Intent(this, WebPlayerActivity::class.java).putExtra(WebPlayerActivity.EXTRA_ID, id))
            finish()
        }
        dialog.show()
    }

    private fun offerWebPlayer(reason: String) {
        findViewById<View>(R.id.loading).visibility = View.GONE
        if (isFinishing || isDestroyed) return
        val id = YoutubeLink.parse(videoUrl)?.id
        val dialog = androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle("Couldn't play in MBplayer")
            .setMessage("$reason\n\nDetails and a connection test: ⚙ → Settings categories → Problem report.")
            .setPositiveButton("Try again") { _, _ ->
                retries = 0
                loadVideo(player.currentPosition)
            }
            .setNegativeButton("Copy report") { _, _ -> ErrorLog.copyReport(this) }
        if (id != null) dialog.setNeutralButton("Web player") { _, _ ->
            startActivity(Intent(this, WebPlayerActivity::class.java).putExtra(WebPlayerActivity.EXTRA_ID, id))
            finish()
        }
        dialog.show()
    }

    /** The video the player holds now (for remembering where you stopped). */
    private var posUrl = ""

    private fun savePos() {
        if (!::player.isInitialized || owner !== this || posUrl.isEmpty() || wasLive) return
        val d = player.duration
        Library.savePosition(this, posUrl, player.currentPosition, if (d == C.TIME_UNSET) 0 else d)
    }

    private val posSaver = object : Runnable {
        override fun run() {
            if (::player.isInitialized && player.isPlaying) savePos()
            handler.postDelayed(this, 5000)
        }
    }

    private fun play(requested: Long, prebuilt: Pair<MediaSource?, MediaSource?>? = null) {
        val info = info ?: return
        savePos() // the video that was playing before this one
        // No time in the link: continue where you stopped last time.
        val position = if (requested > 0) requested
            else if (wasLive) 0L else Library.savedPosition(this, videoUrl)
        posUrl = videoUrl
        val (source, fb) = prebuilt ?: buildSource(info)
        fallback = fb
        if (source == null) {
            offerWebPlayer("YouTube sent no stream MBplayer can play for this video.")
            return
        }
        applyQuality()
        applySubtitles()
        val subs = subtitleSources(info)
        val full = if (subs.isEmpty()) source else MergingMediaSource(source, *subs.toTypedArray())
        player.setMediaSource(full, position)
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
        ProgressiveMediaSource.Factory(plainDataSource).setLoadErrorHandlingPolicy(retryPolicy).createMediaSource(mediaItem(info, stream.content))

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
        return DashMediaSource.Factory(dashDataSource).setLoadErrorHandlingPolicy(retryPolicy).createMediaSource(parsed, mediaItem(info, videos.first().content))
    }

    /** The audio track that is playing now (null when the video has only one). */
    @Volatile private var playingAudioTrack: String? = null

    private fun isOriginal(st: org.schabi.newpipe.extractor.stream.AudioStream) =
        st.audioTrackType == null || st.audioTrackType == AudioTrackType.ORIGINAL

    /** Streams in the chosen audio language when this video has it, otherwise the original. */
    private fun inChosenLanguage(streams: List<org.schabi.newpipe.extractor.stream.AudioStream>): List<org.schabi.newpipe.extractor.stream.AudioStream> {
        val lang = prefs.getString(KEY_AUDIO_LANG, "") ?: ""
        if (lang.isNotEmpty()) {
            val picked = streams.filter { it.audioLocale?.language == lang }
            if (picked.isNotEmpty()) return picked.filter { isOriginal(it) }.ifEmpty { picked }
        }
        return streams.filter { isOriginal(it) }.ifEmpty { streams }
    }

    private fun bestAudio(info: StreamInfo) = inChosenLanguage(
        info.audioStreams.filter { usable(it) && it.format == MediaFormat.M4A && it.itagItem != null }
    ).maxByOrNull { it.averageBitrate }.also { playingAudioTrack = it?.audioTrackId }

    /** One entry per language the video offers (dubbed or original). */
    private fun audioLanguages(info: StreamInfo) = info.audioStreams
        .filter { usable(it) && it.format == MediaFormat.M4A && it.audioLocale != null }
        .distinctBy { it.audioLocale!!.language }

    private fun setUpDownloads(info: StreamInfo) {
        val button = findViewById<TextView>(R.id.download)
        downloadReady = false
        val audio = bestAudio(info) ?: return
        downloadReady = true // offered in the ＋ menu; the box only shows while a download runs
        val name = Downloads.safeName(info.name)
        fun tmp(ext: String) = File(cacheDir, "dl_${System.nanoTime()}.$ext")

        fun downloadAudio(which: Int) {
                    runDownload(button, "⬇") { progress ->
                        val m4a = tmp("m4a")
                        try {
                            Downloads.fetch(audio, m4a) { done, total -> progress(done, total, if (which == 0) "↓" else "") }
                            if (which == 0) {
                                val mp3 = tmp("mp3")
                                try {
                                    Downloads.toMp3(m4a, mp3) { pct -> progress(pct.toLong(), 100, "MP3 ") }
                                    Downloads.publish(applicationContext, mp3, "$name.mp3", "audio/mpeg")
                                } finally { mp3.delete() }
                            } else {
                                Downloads.publish(applicationContext, m4a, "$name.m4a", "audio/mp4")
                            }
                        } finally { m4a.delete() }
                    }
        }

        fun chooseVideo() {
            val options = downloadOptions(info)
            if (options.isEmpty()) {
                toast("No downloadable video format")
                return
            }
            val labels = options.map { (v, _) ->
                val size = v.itagItem?.contentLength?.takeIf { it > 0 }?.let { " · ${it / 1_048_576} MB" } ?: ""
                qualityLabel(v.height) + size
            }
            Sheet.show(this, "Download video", labels) { which ->
                    val (video, webm) = options[which]
                    val sound = if (webm) bestOpus(info) ?: return@show else audio
                    val ext = if (webm) "webm" else "mp4"
                    runDownload(button, "⬇") { progress ->
                        val v = tmp(ext); val a = tmp(if (webm) "weba" else "m4a"); val out = tmp(ext)
                        try {
                            val vTotal = video.itagItem?.contentLength ?: 0L
                            val aTotal = sound.itagItem?.contentLength ?: 0L
                            Downloads.fetch(video, v) { done, _ -> progress(done, vTotal + aTotal, "") }
                            Downloads.fetch(sound, a) { done, _ -> progress(vTotal + done, vTotal + aTotal, "") }
                            Downloads.mux(v, a, out, webm)
                            Downloads.publish(applicationContext, out, "$name (${video.height}p).$ext", if (webm) "video/webm" else "video/mp4")
                        } finally { listOf(v, a, out).forEach(File::delete) }
                    }
            }
        }

        button.setOnClickListener {
            if (!button.isEnabled) return@setOnClickListener
            Sheet.show(this, "Download", listOf("🎬  Video", "🎵  MP3 · 320 kbps", "🎵  M4A · original (faster)")) { which ->
                when (which) {
                    0 -> chooseVideo()
                    1 -> downloadAudio(0)
                    else -> downloadAudio(1)
                }
            }
        }
    }

    /**
     * One entry per height, highest first. H.264 (MP4) where YouTube has it (up to 1080p),
     * VP9 (WebM) for 1440p / 4K, which YouTube only offers in that format.
     */
    private fun downloadOptions(info: StreamInfo): List<Pair<VideoStream, Boolean>> {
        val avc = info.videoOnlyStreams.filter {
            usable(it) && it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("avc1") == true
        }.map { it to false }
        val vp9 = if (bestOpus(info) == null) emptyList() else info.videoOnlyStreams.filter {
            usable(it) && it.format == MediaFormat.WEBM && it.codec?.startsWith("vp") == true
        }.map { it to true }
        val av1 = if (Build.VERSION.SDK_INT < 34) emptyList() else info.videoOnlyStreams.filter {
            usable(it) && it.format == MediaFormat.MPEG_4 && it.codec?.startsWith("av01") == true
        }.map { it to false }
        return (avc + vp9 + av1)
            .sortedWith(compareByDescending<Pair<VideoStream, Boolean>> { it.first.height }.thenBy { it.second })
            .distinctBy { it.first.height }
    }

    private fun bestOpus(info: StreamInfo) = inChosenLanguage(
        info.audioStreams.filter { usable(it) && it.format == MediaFormat.WEBMA_OPUS }
    ).maxByOrNull { it.averageBitrate }

    /** Runs a download off the main thread, showing % on the button. */
    private fun runDownload(button: TextView, label: String, task: ((Long, Long, String) -> Unit) -> String) {
        if (!button.isEnabled) return
        button.isEnabled = false
        button.visibility = View.VISIBLE // shows the progress %
        toast("Downloading…")
        val app = applicationContext
        thread {
            val result = runCatching {
                task { done, total, prefix ->
                    if (total > 0) button.post { button.text = "$prefix${(done * 100 / total).coerceAtMost(100)}%" }
                }
            }
            button.post {
                button.isEnabled = true
                button.text = label
                button.visibility = View.GONE
                result.onSuccess { Toast.makeText(app, "Saved to $it", Toast.LENGTH_LONG).show() }
                    .onFailure { Toast.makeText(app, "Download failed: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }

    /** The stream to play and, for DASH, the single-file fallback. Safe to call off the main thread. */
    private fun buildSource(info: StreamInfo): Pair<MediaSource?, MediaSource?> {
        // Live streams (youtube.com/live/… links): play YouTube's live HLS/DASH feed directly.
        val live = info.streamType == org.schabi.newpipe.extractor.stream.StreamType.LIVE_STREAM ||
            info.streamType == org.schabi.newpipe.extractor.stream.StreamType.AUDIO_LIVE_STREAM
        val hls = info.hlsUrl?.takeIf { it.isNotEmpty() }
            ?: (info.videoStreams + info.videoOnlyStreams)
                .firstOrNull { it.isUrl && it.deliveryMethod == DeliveryMethod.HLS }?.content
        if (hls != null && (live || info.videoOnlyStreams.none(::usable))) {
            return HlsMediaSource.Factory(liveDataSource).setLoadErrorHandlingPolicy(retryPolicy).createMediaSource(mediaItem(info, hls)) to null
        }
        if (live && !info.dashMpdUrl.isNullOrEmpty()) {
            return androidx.media3.exoplayer.dash.DashMediaSource.Factory(liveDataSource).setLoadErrorHandlingPolicy(retryPolicy)
                .createMediaSource(mediaItem(info, info.dashMpdUrl)) to null
        }

        val muxed = info.videoStreams
            .filter { usable(it) && it.format == MediaFormat.MPEG_4 }
            .maxByOrNull { it.height }
            ?.let { progressive(info, it) }

        val videos = videoChoices(info)
        val audio = bestAudio(info)

        if (videos.isNotEmpty() && audio != null) {
            return (runCatching { dash(info, videos, audio) }.getOrElse {
                // Manifest failed: play best single quality as plain downloads.
                val h = prefs.getInt(KEY_QUALITY, 0).let { if (it == 0) 1080 else it }
                val v = videos.firstOrNull { it.height <= h } ?: videos.last()
                MergingMediaSource(progressive(info, v), progressive(info, audio))
            }) to muxed
        }
        return muxed to null
    }

    // ---- Subtitles ----

    private fun subtitleStreams(info: StreamInfo) = info.subtitles
        .filter { it.format == MediaFormat.VTT && it.isUrl }
        .sortedBy { it.isAutoGenerated }
        .distinctBy { it.languageTag }
        .take(30)

    private val subtitleData by lazy {
        androidx.media3.datasource.DefaultHttpDataSource.Factory().setUserAgent(USER_AGENT)
    }

    /** The text track for the saved language (none when subtitles are off). */
    private fun subtitleSources(info: StreamInfo): List<MediaSource> {
        val lang = prefs.getString(KEY_SUBS, "") ?: ""
        if (lang.isEmpty()) return emptyList()
        val sub = subtitleStreams(info).firstOrNull { it.languageTag == lang } ?: return emptyList()
        return listOfNotNull(subtitleSource(sub))
    }

    private fun subtitleSource(sub: org.schabi.newpipe.extractor.stream.SubtitlesStream): MediaSource? = run {
        runCatching {
            val label = sub.displayLanguageName + if (sub.isAutoGenerated) " (auto)" else ""
            val format = androidx.media3.common.Format.Builder()
                .setSampleMimeType(androidx.media3.common.MimeTypes.TEXT_VTT)
                .setLanguage(sub.languageTag)
                .setLabel(label)
                .setId("sub:${sub.languageTag}")
                .build()
            val parsers = androidx.media3.extractor.text.DefaultSubtitleParserFactory()
            val extractors = androidx.media3.extractor.ExtractorsFactory {
                arrayOf(androidx.media3.extractor.text.SubtitleExtractor(parsers.create(format), format))
            }
            ProgressiveMediaSource.Factory(subtitleData, extractors)
                .createMediaSource(MediaItem.fromUri(sub.content))
        }.getOrNull()
    }

    /** Saved language turns subtitles on for every video that has it; empty = off. */
    private fun applySubtitles() {
        val lang = prefs.getString(KEY_SUBS, "") ?: ""
        player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, lang.isEmpty())
            .setPreferredTextLanguage(lang.ifEmpty { null })
            .build()
    }

    private fun showSubtitlePicker() {
        val subs = subtitleStreams(info ?: return)
        if (subs.isEmpty()) {
            toast("No subtitles for this video")
            return
        }
        val labels = listOf("Off") + subs.map { it.displayLanguageName + if (it.isAutoGenerated) " (auto)" else "" }
        val saved = prefs.getString(KEY_SUBS, "") ?: ""
        val current = if (saved.isEmpty()) 0 else subs.indexOfFirst { it.languageTag == saved } + 1
        Sheet.show(this, "Subtitles", labels, current) { which ->
            prefs.edit().putString(KEY_SUBS, if (which == 0) "" else subs[which - 1].languageTag).apply()
            play(player.currentPosition) // reload with the chosen language's track
        }
    }

    /** Dubbed videos: pick the spoken language. Remembered for other videos that offer it. */
    private fun showAudioPicker() {
        val langs = audioLanguages(info ?: return)
        if (langs.size < 2) {
            toast("This video has only one audio language")
            return
        }
        val labels = langs.map { st ->
            val name = st.audioLocale!!.getDisplayLanguage(java.util.Locale.getDefault()).replaceFirstChar { it.uppercase() }
            name + when (st.audioTrackType) {
                AudioTrackType.ORIGINAL -> " (original)"
                AudioTrackType.DUBBED -> " (dubbed)"
                AudioTrackType.DESCRIPTIVE -> " (described)"
                else -> ""
            }
        }
        val current = langs.indexOfFirst { it.audioTrackId == playingAudioTrack }.coerceAtLeast(0)
        Sheet.show(this, "Audio language", labels, current) { which ->
            val chosen = langs[which]
            // Picking the original clears the choice, so other videos play in their own language.
            prefs.edit().putString(KEY_AUDIO_LANG, if (isOriginal(chosen)) "" else chosen.audioLocale!!.language).apply()
            freshLinks.clear()
            play(player.currentPosition) // reload with the chosen language
        }
    }

    // ---- Seek preview: storyboard frame above the seek bar while dragging ----

    private var storyboard: org.schabi.newpipe.extractor.stream.Frameset? = null
    private val storyboardPages = HashMap<Int, android.graphics.Bitmap>()
    private val loadingPages = HashSet<Int>()
    private var scrubbing = false
    private var scrubPosition = 0L
    private var previewListenerAdded = false

    private fun setUpSeekPreview(info: StreamInfo) {
        storyboardPages.clear()
        loadingPages.clear()
        lastPreviewFrame = -1
        // Sharpest storyboard that is still small enough to load quickly.
        storyboard = info.previewFrames
            .filter { it.urls.isNotEmpty() && it.frameWidth > 0 && it.durationPerFrame > 0 }
            .let { sets -> sets.filter { it.frameWidth <= 320 }.maxByOrNull { it.frameWidth } ?: sets.minByOrNull { it.frameWidth } }
        storyboard?.let { loadPage(it, 0) } // first page ready before the first drag
        if (previewListenerAdded) return
        val bar = playerView.findViewById<androidx.media3.ui.DefaultTimeBar>(androidx.media3.ui.R.id.exo_progress) ?: return
        previewListenerAdded = true
        val preview = findViewById<ImageView>(R.id.seekPreview)
        bar.addListener(object : androidx.media3.ui.TimeBar.OnScrubListener {
            override fun onScrubStart(timeBar: androidx.media3.ui.TimeBar, position: Long) {
                scrubbing = true
                showPreview(bar, preview, position)
            }
            override fun onScrubMove(timeBar: androidx.media3.ui.TimeBar, position: Long) =
                showPreview(bar, preview, position)
            override fun onScrubStop(timeBar: androidx.media3.ui.TimeBar, position: Long, canceled: Boolean) {
                scrubbing = false
                preview.visibility = View.GONE
            }
        })
    }

    private fun showPreview(bar: View, preview: ImageView, position: Long) {
        scrubPosition = position
        val fs = storyboard ?: return
        val perPage = fs.framesPerPageX * fs.framesPerPageY
        if (perPage <= 0) return
        val frame = (position / fs.durationPerFrame).toInt().coerceIn(0, maxOf(fs.totalCount - 1, 0))
        val page = frame / perPage
        val bitmap = storyboardPages[page]
        if (bitmap == null) {
            loadPage(fs, page)
            return
        }
        if (frame == lastPreviewFrame && preview.visibility == View.VISIBLE) {
            positionPreview(bar, preview, position)
            return
        }
        lastPreviewFrame = frame
        val rel = frame % perPage
        val left = (rel % fs.framesPerPageX) * fs.frameWidth
        val top = (rel / fs.framesPerPageX) * fs.frameHeight
        val w = minOf(fs.frameWidth, bitmap.width - left)
        val h = minOf(fs.frameHeight, bitmap.height - top)
        if (w <= 0 || h <= 0) return
        preview.setImageBitmap(android.graphics.Bitmap.createBitmap(bitmap, left, top, w, h))
        positionPreview(bar, preview, position)
    }

    private var lastPreviewFrame = -1

    /** Center over the finger, just above the seek bar. */
    private fun positionPreview(bar: View, preview: ImageView, position: Long) {
        val parent = preview.parent as View
        val barLoc = IntArray(2).also { bar.getLocationInWindow(it) }
        val parentLoc = IntArray(2).also { parent.getLocationInWindow(it) }
        val duration = player.duration.takeIf { it > 0 } ?: return
        val pw = preview.layoutParams.width
        val ph = preview.layoutParams.height
        val x = barLoc[0] - parentLoc[0] + bar.width * (position.toFloat() / duration) - pw / 2f
        preview.translationX = x.coerceIn(0f, (parent.width - pw).toFloat().coerceAtLeast(0f))
        preview.translationY = (barLoc[1] - parentLoc[1] - ph - 12 * resources.displayMetrics.density).coerceAtLeast(0f)
        preview.visibility = View.VISIBLE
    }

    private fun loadPage(fs: org.schabi.newpipe.extractor.stream.Frameset, page: Int) {
        val url = fs.urls.getOrNull(page) ?: return
        if (!loadingPages.add(page)) return
        thread {
            val bmp = runCatching {
                OkDownloader.client.newCall(okhttp3.Request.Builder().url(url).build()).execute().use { resp ->
                    if (!resp.isSuccessful) null
                    else android.graphics.BitmapFactory.decodeStream(resp.body!!.byteStream())
                }
            }.getOrNull()
            runOnUiThread {
                loadingPages.remove(page)
                if (bmp == null || storyboard !== fs || isDestroyed) return@runOnUiThread
                storyboardPages[page] = bmp
                val bar = playerView.findViewById<View>(androidx.media3.ui.R.id.exo_progress)
                if (scrubbing && bar != null) showPreview(bar, findViewById(R.id.seekPreview), scrubPosition)
            }
        }
    }

    // ---- SponsorBlock: skip sponsor, self-promo and "subscribe" reminders ----

    private var segments: List<Pair<Long, Long>> = emptyList()
    private val skipped = HashSet<Int>()
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())

    private fun loadSponsorSegments() {
        segments = emptyList()
        skipped.clear()
        handler.removeCallbacks(sponsorCheck)
        if (Prefs.skipCategories(this).isEmpty()) return
        val id = YoutubeLink.parse(videoUrl)?.id ?: return
        val url = videoUrl
        thread {
            val found = runCatching {
                val cats = Uri.encode(org.json.JSONArray(Prefs.skipCategories(this)).toString())
                val req = okhttp3.Request.Builder()
                    .url("https://sponsor.ajay.app/api/skipSegments?videoID=$id&categories=$cats")
                    .build()
                OkDownloader.client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return@use emptyList<Pair<Long, Long>>()
                    val arr = org.json.JSONArray(resp.body!!.string())
                    List(arr.length()) { arr.getJSONObject(it) }
                        .filter { it.optString("actionType", "skip") == "skip" }
                        .map { it.getJSONArray("segment").let { s -> (s.getDouble(0) * 1000).toLong() to (s.getDouble(1) * 1000).toLong() } }
                }
            }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed || url != videoUrl || found.isEmpty()) return@runOnUiThread
                segments = found
                handler.post(sponsorCheck)
            }
        }
    }

    private val sponsorCheck: Runnable = object : Runnable {
        override fun run() {
            if (isDestroyed || owner !== this@PlayerActivity) return
            val pos = player.currentPosition
            segments.forEachIndexed { i, (start, end) ->
                if (i !in skipped && pos in start until end - 300) {
                    skipped += i
                    player.seekTo(end)
                    flash("Skipped sponsor")
                }
            }
            handler.postDelayed(this, 500)
        }
    }

    // ---- Watch later / playlists ----

    private var downloadReady = false

    private fun showSaveMenu() {
        val info = info ?: return
        val video = Video(info.url, info.name, info.uploaderName, info.thumbnails.maxByOrNull { it.height }?.url,
            info.duration, uploaderUrl = info.uploaderUrl)
        val lists = Library.playlists(this).map { it.first }
        Sheet.show(this, "Save", listOf("⬇ Download (video or MP3)") + lists + "＋ New playlist") { pick ->
            if (pick == 0) {
                if (downloadReady) findViewById<TextView>(R.id.download).performClick()
                else toast("Download isn't available for this video")
                return@show
            }
            val which = pick - 1
            if (which < lists.size) {
                val added = Library.addToPlaylist(this, lists[which], video)
                toast(if (added) "Saved to ${lists[which]}" else "Already in ${lists[which]}")
            } else {
                val input = android.widget.EditText(this).apply { hint = "Playlist name"; setSingleLine() }
                AlertDialog.Builder(this)
                    .setTitle("New playlist")
                    .setView(input)
                    .setPositiveButton("Create") { _, _ ->
                        val name = input.text.toString().trim()
                        if (name.isNotEmpty()) {
                            Library.addToPlaylist(this, name, video)
                            toast("Saved to $name")
                        }
                    }
                    .setNegativeButton("Cancel", null)
                    .show()
            }
        }
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    override fun onDestroy() {
        super.onDestroy()
        Prefs.listeners -= prefsChanged
        prefetcher.shutdownNow()
        if (!::player.isInitialized) return
        player.removeListener(errorListener)
        player.removeAnalyticsListener(dropListener)
        handler.removeCallbacks(sponsorCheck)
        handler.removeCallbacks(posSaver)
        savePos()
        controllerFuture?.let { MediaController.releaseFuture(it) }
        runCatching { unregisterReceiver(pipReceiver) }
        if (owner !== this) return
        PlayerHolder.onNext = null
        PlayerHolder.onPrevious = null
        owner = null
        // Back button or the floating window's ✕ closes the video; Home or ⬆ keeps it playing.
        if (isFinishing && !keepPlaying) {
            player.stop()
            player.clearMediaItems()
        }
    }
}
