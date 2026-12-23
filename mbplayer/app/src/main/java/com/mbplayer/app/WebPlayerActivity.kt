package com.mbplayer.app

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import kotlin.concurrent.thread
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * For videos YouTube only lets its own player show (e.g. "made for kids"): YouTube's embedded
 * player, laid out like MBplayer's own screen: search + tabs on top, video docked below,
 * full screen when the phone is turned.
 */
class WebPlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_ID = "video_id"
    }

    private lateinit var web: WebView
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(EXTRA_ID)?.takeIf { it.matches(Regex("[A-Za-z0-9_-]{11}")) }
            ?: return finish()
        setContentView(R.layout.activity_web_player)
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        PlayerHolder.pause() // only one video at a time
        web = findViewById<WebView>(R.id.web).apply {
            setBackgroundColor(0xFF000000.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webChromeClient = object : WebChromeClient() {
                // The player's own full-screen button.
                override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                    customView = view
                    customCallback = callback
                    (window.decorView as FrameLayout).addView(view, FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                    bars(show = false)
                }

                override fun onHideCustomView() = exitCustomView()
            }
        }
        // YouTube's IFrame Player API: tells us the title once it plays (for History)
        // and gives clear error codes instead of a silent black box.
        val html = """
            <html><head><meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="referrer" content="strict-origin-when-cross-origin"></head>
            <body style="margin:0;background:#000">
            <div id="player" style="position:fixed;inset:0;width:100%;height:100%"></div>
            <script>
            var saved = false;
            function onYouTubeIframeAPIReady() {
              new YT.Player('player', {
                width: '100%', height: '100%', videoId: '$id', host: 'https://www.youtube-nocookie.com',
                playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
                events: {
                  onReady: function(e) {
                    var d = e.target.getVideoData() || {};
                    MB.ready(d.title || '', d.author || '');
                  },
                  onStateChange: function(e) {
                    if (e.data == 1 && !saved) {
                      saved = true;
                      var d = e.target.getVideoData() || {};
                      MB.played(d.title || '', d.author || '', Math.round(e.target.getDuration() || 0));
                    }
                  },
                  onError: function(e) { MB.error(e.data); }
                }
              });
            }
            </script>
            <script src="https://www.youtube.com/iframe_api"></script>
            </body></html>
        """.trimIndent()
        web.addJavascriptInterface(Bridge(id), "MB")
        // A real https origin is needed, or YouTube refuses to load the embed.
        web.loadDataWithBaseURL("https://mbplayer.app/", html, "text/html", "utf-8", null)
        setUpTopBar()
        setUpList(id)
        layoutFor(resources.configuration)
    }

    /** Called from the page: adds the video to History once it starts, shows player errors. */
    inner class Bridge(private val id: String) {
        @JavascriptInterface
        fun ready(title: String, author: String) = runOnUiThread {
            if (!isDestroyed) showInfo(id, title, author)
        }

        @JavascriptInterface
        fun played(title: String, author: String, seconds: Int) = runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            showInfo(id, title, author)
            Library.addToHistory(this@WebPlayerActivity, Video(
                url = "https://www.youtube.com/watch?v=$id",
                title = title.ifBlank { "YouTube video" },
                uploader = author.ifBlank { null },
                thumb = "https://i.ytimg.com/vi/$id/hqdefault.jpg",
                duration = seconds.toLong(),
                uploaderUrl = channelUrl))
        }

        @JavascriptInterface
        fun error(code: Int) = runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            findViewById<TextView>(R.id.webNote).text = when (code) {
                2 -> "This link doesn't point to a valid video."
                5 -> "The video couldn't play on this device. Try again."
                100 -> "This video was removed or is private."
                101, 150 -> "The owner doesn't allow this video outside the YouTube app."
                153 -> "YouTube didn't accept the player. Close and try again."
                else -> "YouTube couldn't play this video (error $code)."
            }
            findViewById<View>(R.id.webNote).visibility = View.VISIBLE
        }
    }

    // ---- Info row + endless list, like the native player ----
    private var shownFor: String? = null
    private var vTitle = ""
    private var vAuthor = ""
    private var channelUrl: String? = null
    private val related = mutableListOf<Video>()
    private val seen = HashSet<String>()
    private var seed = 0
    private var loadingMore = false

    /** Tapping a video below opens it in MBplayer's own player. */
    private val adapter = VideoAdapter { item ->
        InfoCache.prefetch(item.url)
        startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, item.url))
        finish()
    }

    private fun setUpList(id: String) {
        seen += id
        findViewById<RecyclerView>(R.id.related).apply {
            useVideoGrid()
            adapter = this@WebPlayerActivity.adapter
            addOnScrollListener(object : RecyclerView.OnScrollListener() {
                override fun onScrolled(rv: RecyclerView, dx: Int, dy: Int) {
                    val lm = rv.layoutManager as LinearLayoutManager
                    if (dy > 0 && lm.findLastVisibleItemPosition() >= related.size - 6) loadMore()
                }
            })
        }
    }

    private fun append(items: List<Video>) {
        related += items.filterNot { Library.isHidden(this, it) }
            .filter { seen.add(YoutubeLink.parse(it.url)?.id ?: it.url) }
        adapter.submit(related.toList())
    }

    private fun showInfo(id: String, newTitle: String, newAuthor: String) {
        if (newTitle.isNotBlank()) vTitle = newTitle
        if (newAuthor.isNotBlank()) vAuthor = newAuthor
        findViewById<TextView>(R.id.videoTitle).text = vTitle
        findViewById<TextView>(R.id.channelName).text = vAuthor.ifBlank { null }?.let { "$it  ›" }
        if (shownFor == id || vTitle.isBlank()) return
        shownFor = id
        val url = "https://www.youtube.com/watch?v=$id"
        findViewById<TextView>(R.id.save).apply {
            visibility = View.VISIBLE
            setOnClickListener { showSaveMenu(url) }
        }
        findViewById<TextView>(R.id.nope).apply {
            visibility = View.VISIBLE
            setOnClickListener {
                Library.notInterested(this@WebPlayerActivity, url, channelUrl, vAuthor.ifBlank { null })
                Toast.makeText(this@WebPlayerActivity, "Not interested: you'll see less like this", Toast.LENGTH_LONG).show()
                related.removeAll { Library.isHidden(this@WebPlayerActivity, it) }
                related.firstOrNull()?.let { next ->
                    startActivity(Intent(this@WebPlayerActivity, PlayerActivity::class.java)
                        .putExtra(PlayerActivity.EXTRA_URL, next.url))
                }
                finish()
            }
        }
        findViewById<TextView>(R.id.share).apply {
            visibility = View.VISIBLE
            setOnClickListener { shareVideo(this@WebPlayerActivity, url, vTitle) }
        }
        // YouTube's player only gives title + channel name: a search by title finds the
        // channel's link (for Subscribe) and similar videos to start the list.
        thread {
            val found = runCatching {
                val ex = ServiceList.YouTube.getSearchExtractor(vTitle)
                ex.fetchPage()
                ex.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
            }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                channelUrl = found.firstOrNull { YoutubeLink.parse(it.url)?.id == id }?.uploaderUrl
                    ?: found.firstOrNull { vAuthor.isNotBlank() && it.uploader == vAuthor }?.uploaderUrl
                showSubscribe()
                append(found)
                loadMore()
            }
        }
    }

    private fun showSubscribe() {
        val url = channelUrl ?: return
        val button = findViewById<TextView>(R.id.subscribe)
        val ch = findViewById<TextView>(R.id.channelName)
        ch.setOnClickListener {
            startActivity(Intent(this, ChannelActivity::class.java)
                .putExtra(ChannelActivity.EXTRA_URL, url).putExtra(ChannelActivity.EXTRA_NAME, vAuthor))
        }
        fun render(subscribed: Boolean) {
            button.text = if (subscribed) "Subscribed" else "Subscribe"
            button.setBackgroundResource(if (subscribed) R.drawable.pill_subscribed else R.drawable.pill_subscribe)
        }
        render(Library.isSubscribed(this, url, vAuthor))
        button.visibility = View.VISIBLE
        button.setOnClickListener {
            render(Library.toggleSubscription(this, Channel(url, vAuthor.ifBlank { url })))
            adapter.notifyDataSetChanged()
        }
        adapter.onSubscribeChanged = { render(Library.isSubscribed(this, url, vAuthor)) }
    }

    /** Endless: keeps adding videos related to the ones already in the list. */
    private fun loadMore() {
        if (loadingMore || seed >= related.size || YtLimit.blocked()) return
        loadingMore = true
        val from = related[seed++]
        thread {
            val more = runCatching {
                StreamInfo.getInfo(ServiceList.YouTube, from.url).relatedItems
                    .filterIsInstance<StreamInfoItem>().map { it.toVideo() }
            }.getOrDefault(emptyList())
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loadingMore = false
                append(more)
                if (more.isEmpty()) loadMore()
            }
        }
    }

    private fun showSaveMenu(url: String) {
        val id = YoutubeLink.parse(url)?.id ?: return
        val video = Video(url, vTitle, vAuthor.ifBlank { null }, "https://i.ytimg.com/vi/$id/hqdefault.jpg", 0L,
            uploaderUrl = channelUrl)
        val lists = Library.playlists(this).map { it.first }
        Sheet.show(this, "Save", lists + "＋ New playlist") { pick ->
            if (pick < lists.size) {
                val added = Library.addToPlaylist(this, lists[pick], video)
                Toast.makeText(this, if (added) "Saved to ${lists[pick]}" else "Already in ${lists[pick]}",
                    Toast.LENGTH_LONG).show()
            } else {
                val input = EditText(this).apply { hint = "Playlist name"; setSingleLine() }
                AlertDialog.Builder(this)
                    .setTitle("New playlist")
                    .setView(input)
                    .setPositiveButton("Create") { _, _ ->
                        val name = input.text.toString().trim()
                        if (name.isNotEmpty()) {
                            Library.addToPlaylist(this, name, video)
                            Toast.makeText(this, "Saved to $name", Toast.LENGTH_LONG).show()
                        }
                    }
                    .setNegativeButton("Cancel", null)
                    .show()
            }
        }
    }

    private fun exitCustomView() {
        customView?.let { (window.decorView as FrameLayout).removeView(it) }
        customView = null
        customCallback?.onCustomViewHidden()
        customCallback = null
        layoutFor(resources.configuration)
    }

    private fun bars(show: Boolean) {
        val c = WindowCompat.getInsetsController(window, window.decorView)
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (show) c.show(WindowInsetsCompat.Type.systemBars()) else c.hide(WindowInsetsCompat.Type.systemBars())
    }

    /** Upright: tabs on top, 16:9 video. Turned: video fills the screen. */
    private fun layoutFor(config: Configuration) {
        val full = config.orientation == Configuration.ORIENTATION_LANDSCAPE
        findViewById<View>(R.id.playerTopBar).visibility = if (full) View.GONE else View.VISIBLE
        findViewById<View>(R.id.webNote).visibility = if (full) View.GONE else View.VISIBLE
        findViewById<View>(R.id.webSpacer).visibility = if (full) View.GONE else View.VISIBLE
        val lp = web.layoutParams as LinearLayout.LayoutParams
        if (full) { lp.height = 0; lp.weight = 1f } else {
            lp.height = resources.displayMetrics.widthPixels * 9 / 16; lp.weight = 0f
        }
        web.layoutParams = lp
        bars(show = !full)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        findViewById<RecyclerView>(R.id.related).useVideoGrid()
        if (customView == null) layoutFor(newConfig)
    }

    private fun setUpTopBar() {
        mapOf(R.id.pTabHome to "HOME", R.id.pTabReels to "REELS", R.id.pTabSubs to "SUBS",
            R.id.pTabHistory to "HISTORY", R.id.pTabSaved to "SAVED", R.id.pTabSettings to "SETTINGS"
        ).forEach { (vid, name) -> findViewById<View>(vid).setOnClickListener { goToList(name, null) } }
        val searchBox = findViewById<android.widget.AutoCompleteTextView>(R.id.playerSearch)
        SearchSuggest.attach(searchBox) { q ->
            getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(searchBox.windowToken, 0)
            goToList(null, q)
        }
        searchBox.setOnEditorActionListener { v, actionId, _ ->
            if (actionId != EditorInfo.IME_ACTION_SEARCH) return@setOnEditorActionListener false
            val q = v.text.toString().trim()
            if (q.isNotEmpty()) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                goToList(null, q)
            }
            true
        }
    }

    private fun goToList(tab: String?, query: String?) {
        MainActivity.pendingTab = tab
        MainActivity.pendingQuery = query
        startActivity(Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        finish()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (customView != null) exitCustomView() else super.onBackPressed()
    }

    override fun onPause() {
        super.onPause()
        if (::web.isInitialized) web.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) web.onResume()
    }

    override fun onDestroy() {
        // finish() in onCreate (bad link) means the WebView was never made.
        if (::web.isInitialized) {
            web.removeJavascriptInterface("MB")
            web.destroy()
        }
        super.onDestroy()
    }
}
