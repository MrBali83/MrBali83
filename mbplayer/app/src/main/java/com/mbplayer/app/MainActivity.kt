package com.mbplayer.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.content.pm.verify.domain.DomainVerificationManager
import android.content.pm.verify.domain.DomainVerificationUserState
import android.provider.Settings
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.ImageView
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {
    companion object {
        /** Set by the player's top bar: which tab (or search) to show when the list comes to the front. */
        var pendingTab: String? = null
        var pendingQuery: String? = null
        /** When the list screen last came to the front (lets the player check its tab opened). */
        var resumedAt = 0L
    }

    private enum class Tab { SEARCH, HOME, SUBS, HISTORY, SAVED }

    private val adapter = VideoAdapter(
        onClick = { item ->
            if (item.url.contains("/shorts/")) {
                reelsLauncher.launch(Intent(this, ReelsActivity::class.java).putExtra(ReelsActivity.EXTRA_SHORT, item.url))
                return@VideoAdapter
            }
            InfoCache.prefetch(item.url) // start YouTube's lookup now, while the player screen opens
            startActivity(
                Intent(this, PlayerActivity::class.java)
                    .putExtra(PlayerActivity.EXTRA_URL, item.url)
                    .putExtra(PlayerActivity.EXTRA_PLAYLIST, if (tab == Tab.SAVED) openPlaylist else null)
            )
        },
        onLongClick = { item ->
            val name = openPlaylist
            if (tab == Tab.SAVED && name != null) {
                Library.removeFromPlaylist(this, name, item.url)
                toast("Removed from $name")
                show(Tab.SAVED)
            } else if (tab == Tab.HOME) {
                // Long-press a suggestion = not interested.
                Library.notInterested(this, item.url, item.uploaderUrl, item.uploader)
                homeCache = homeCache?.filterNot { Library.isHidden(this, it) }
                toast("Not interested: you'll see less like this")
                show(Tab.HOME)
            }
        },
    )
    private var openPlaylist: String? = null
    private lateinit var savedTab: TextView
    private lateinit var loading: ProgressBar
    private lateinit var empty: TextView
    private lateinit var homeTab: TextView
    private lateinit var subsTab: TextView
    private lateinit var historyTab: TextView
    private var tab = Tab.HOME
    private var loadId = 0

    /** Settings sheets (shared with the player, so its video keeps playing full size). */
    private val settingsMenu = SettingsMenu(
        this,
        onLinkSetup = { startLinkSetup() },
        onImported = { if (tab != Tab.SEARCH) show(tab) },
        onResetGrid = { findViewById<RecyclerView>(R.id.results).useVideoGrid() },
    )

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    private val settings get() = getSharedPreferences("settings", MODE_PRIVATE)
    private val sponsorBlock get() = settings.getBoolean(PlayerActivity.KEY_SPONSORBLOCK, true)

    /** Saved tab: pick Watch later or a playlist; long-press a playlist name to delete it. */
    private fun showPlaylistPicker() {
        val lists = Library.playlists(this)
        Sheet.show(this, "Saved", lists.map { (name, n) -> "$name ($n)" } + "🗑 Delete a playlist") { which ->
            if (which < lists.size) {
                openPlaylist = lists[which].first
                show(Tab.SAVED)
            } else {
                val custom = lists.map { it.first }.filter { it != Library.WATCH_LATER }
                if (custom.isEmpty()) toast("No playlists to delete") else
                    Sheet.show(this, "Delete playlist", custom) { i ->
                        Library.deletePlaylist(this, custom[i])
                        if (openPlaylist == custom[i]) openPlaylist = null
                        toast("Deleted ${custom[i]}")
                        if (tab == Tab.SAVED) show(Tab.SAVED)
                    }
            }
        }
    }

    /** A switch in Settings changed: redraw the cards right away. */
    private val prefsChanged: () -> Unit = { adapter.notifyDataSetChanged() }

    override fun onDestroy() {
        Prefs.listeners -= prefsChanged
        super.onDestroy()
    }

    /** A YouTube link pasted into search opens directly: video, Short, live, channel or playlist. */
    private fun openPastedLink(text: String): Boolean {
        if (!text.contains("youtu")) return false
        // Tolerate stray spaces in a pasted link ("youtube.com /shorts/…").
        val link = (Regex("https?://\\S+").find(text)?.value ?: text)
            .let { if (YoutubeLink.parse(it) == null && text.trim().count { c -> c == ' ' } <= 2) text.replace(Regex("\\s"), "") else it }
        if (link.contains("/shorts/") && YoutubeLink.parse(link) != null) {
            reelsLauncher.launch(Intent(this, ReelsActivity::class.java).putExtra(ReelsActivity.EXTRA_SHORT, link))
            return true
        }
        YoutubeLink.parse(link)?.let {
            InfoCache.prefetch(link)
            startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, link))
            return true
        }
        Regex("youtube\\.com/(@[^/?#]+|channel/[^/?#]+|c/[^/?#]+|user/[^/?#]+)").find(link)?.let { m ->
            val path = m.groupValues[1]
            startActivity(Intent(this, ChannelActivity::class.java)
                .putExtra(ChannelActivity.EXTRA_URL, "https://www.youtube.com/$path")
                .putExtra(ChannelActivity.EXTRA_NAME, path.substringAfterLast('/').removePrefix("@")))
            return true
        }
        Regex("[?&]list=([\\w-]+)").find(link)?.let { m ->
            val url = "https://www.youtube.com/playlist?list=${m.groupValues[1]}"
            tab = Tab.SEARCH
            homeTab.alpha = 0.5f; subsTab.alpha = 0.5f; historyTab.alpha = 0.5f; savedTab.alpha = 0.5f
            load(emptyText = "This playlist is empty or private.") {
                org.schabi.newpipe.extractor.playlist.PlaylistInfo.getInfo(ServiceList.YouTube, url)
                    .relatedItems.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
            }
            return true
        }
        return false
    }

    /** Every version's changes, from the changelog bundled in the app. */
    /**
     * One-tap setup. Android only lets the user change link defaults, so this walks through
     * both screens automatically: enable links for MBplayer, then disable them for YouTube.
     */
    private var setupStep = 0
    private val youtubeHosts = listOf("youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be")
    private val youtubePkg = "com.google.android.youtube"

    private fun linksEnabled(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val state = getSystemService(DomainVerificationManager::class.java)
            ?.getDomainVerificationUserState(packageName) ?: return false
        return youtubeHosts.all { state.hostToStateMap[it] != null && state.hostToStateMap[it] != DomainVerificationUserState.DOMAIN_STATE_NONE }
    }

    private fun youtubeInstalled() = runCatching { packageManager.getPackageInfo(youtubePkg, 0) }.isSuccess

    private fun startLinkSetup() {
        if (!linksEnabled()) {
            setupStep = 1
            toast("Tap \"Add link\", tick all YouTube links, then go back")
            openByDefaultSettings(packageName)
        } else if (youtubeInstalled()) {
            setupStep = 2
            toast("Turn OFF \"Open supported links\" for YouTube, then go back")
            openByDefaultSettings(youtubePkg)
        } else {
            toast("Done. YouTube links open in MBplayer")
        }
    }

    private fun continueLinkSetup() {
        when (setupStep) {
            1 -> if (linksEnabled()) startLinkSetup() else {
                setupStep = 0
                toast("Links not enabled yet. Try Settings again")
            }
            2 -> {
                setupStep = 0
                toast("Done ✅ YouTube links now open in MBplayer")
            }
        }
    }

    private fun openByDefaultSettings(pkg: String) {
        val uri = Uri.parse("package:$pkg")
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            Intent(Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, uri)
        else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)
        runCatching { startActivity(intent) }.onFailure {
            runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)) }
                .onFailure { toast("App not found") }
        }
    }

    /** Swiping right out of Reels lands on Home. */
    private val reelsLauncher = registerForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult()
    ) {
        when (it.resultCode) {
            RESULT_FIRST_USER -> { tab = Tab.HOME; slideIn(-1) }
            RESULT_FIRST_USER + 1 -> { tab = Tab.SUBS; slideIn(1) } // onResume shows it
        }
    }

    /** Swipe sideways to switch tabs: Home ↔ Reels ↔ Subs ↔ History (finger left = next). */
    private val swipeTabs by lazy {
        val density = resources.displayMetrics.density
        android.view.GestureDetector(this, object : android.view.GestureDetector.SimpleOnGestureListener() {
            override fun onFling(e1: android.view.MotionEvent?, e2: android.view.MotionEvent, vx: Float, vy: Float): Boolean {
                val start = e1 ?: return false
                val dx = e2.x - start.x
                val dy = e2.y - start.y
                if (kotlin.math.abs(dx) < 60 * density || kotlin.math.abs(dx) < 1.5f * kotlin.math.abs(dy) ||
                    kotlin.math.abs(vx) < 350 * density) return false
                val order = listOf(Tab.HOME, null, Tab.SUBS, Tab.HISTORY) // null = Reels
                val at = when (tab) { Tab.SEARCH -> 0; Tab.SAVED -> 4; else -> order.indexOf(tab) }
                val target = at + if (dx < 0) 1 else -1
                if (target !in order.indices) return false
                val next = order[target]
                if (next == null) reelsLauncher.launch(Intent(this@MainActivity, ReelsActivity::class.java))
                else {
                    show(next)
                    slideIn(if (dx < 0) 1 else -1)
                }
                return true
            }
        })
    }

    /** Quick slide so a tab swipe feels like a page turn. */
    private fun slideIn(direction: Int) {
        val list = findViewById<View>(R.id.results)
        list.animate().cancel()
        list.translationX = direction * list.width * 0.3f
        list.alpha = 0.3f
        list.animate().translationX(0f).alpha(1f).setDuration(160).start()
    }

    override fun dispatchTouchEvent(ev: android.view.MotionEvent): Boolean {
        // Only watches; lists still scroll normally. A tab swipe cancels the touch so no video opens.
        if (swipeTabs.onTouchEvent(ev) && ev.actionMasked == android.view.MotionEvent.ACTION_UP) {
            val cancel = android.view.MotionEvent.obtain(ev).apply { action = android.view.MotionEvent.ACTION_CANCEL }
            super.dispatchTouchEvent(cancel)
            cancel.recycle()
            return true
        }
        return super.dispatchTouchEvent(ev)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        Prefs.listeners += prefsChanged
        if (savedInstanceState == null) Updater.check(this, silent = true)
        loading = findViewById(R.id.loading)
        empty = findViewById(R.id.empty)
        homeTab = findViewById(R.id.tabHome)
        adapter.onHidden = {
            homeCache = homeCache?.filterNot { Library.isHidden(this, it) }
            feedCache = feedCache?.filterNot { Library.isHidden(this, it) }
        }
        subsTab = findViewById(R.id.tabSubs)
        historyTab = findViewById(R.id.tabHistory)
        savedTab = findViewById(R.id.tabSaved)
        savedTab.setOnClickListener { showPlaylistPicker() }
        findViewById<TextView>(R.id.tabReels).setOnClickListener {
            reelsLauncher.launch(Intent(this, ReelsActivity::class.java))
        }
        findViewById<RecyclerView>(R.id.results).apply {
            useVideoGrid()
            setHasFixedSize(true)
            setItemViewCacheSize(12)
            adapter = this@MainActivity.adapter
        }
        val searchBox = findViewById<android.widget.AutoCompleteTextView>(R.id.search)
        SearchSuggest.attach(searchBox) { q ->
            getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(searchBox.windowToken, 0)
            searchBox.clearFocus()
            runSearch(q)
        }
        searchBox.setOnEditorActionListener { v, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                (v as? android.widget.AutoCompleteTextView)?.dismissDropDown()
                v.clearFocus()
                runSearch(v.text.toString().trim())
                true
            } else false
        }
        findViewById<TextView>(R.id.tabBackup).setOnClickListener { settingsMenu.show() }
        homeTab.setOnClickListener {
            if (tab == Tab.HOME) homeCache = null // tap Home again = fresh suggestions
            show(Tab.HOME)
        }
        subsTab.setOnClickListener { show(Tab.SUBS) }
        historyTab.setOnClickListener { show(Tab.HISTORY) }
        historyTab.setOnLongClickListener {
            Library.clearHistory(this)
            Toast.makeText(this, "History cleared", Toast.LENGTH_SHORT).show()
            if (tab == Tab.HISTORY) show(Tab.HISTORY)
            true
        }
        if (savedInstanceState == null) window.decorView.postDelayed({ if (!isDestroyed) warmUp() }, 2500)
    }

    // Turning the phone/tablet keeps the list and scroll position; only the columns change.
    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        findViewById<RecyclerView>(R.id.results).useVideoGrid()
    }

    /** Tablets: the app uses the whole screen (status and navigation bars come back with a swipe). */
    private fun tabletFullScreen() {
        if (resources.configuration.smallestScreenWidthDp < 600) return
        val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
        bars.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        bars.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) tabletFullScreen()
    }

    override fun onStop() {
        super.onStop()
        CloudSync.sync(this) // send changes made on this phone
    }

    override fun onResume() {
        super.onResume()
        CloudSync.sync(this) // pick up changes from your other devices
        tabletFullScreen()
        resumedAt = android.os.SystemClock.uptimeMillis()
        continueLinkSetup()
        pendingQuery?.let { q ->
            pendingQuery = null; pendingTab = null
            findViewById<EditText>(R.id.search).setText(q)
            runSearch(q)
            return
        }
        val pending = pendingTab
        pendingTab = null
        when (pending) {
            "HOME" -> tab = Tab.HOME
            "SUBS" -> tab = Tab.SUBS
            "HISTORY" -> tab = Tab.HISTORY
            "SAVED" -> showPlaylistPicker()
            "SETTINGS" -> settingsMenu.show()
            "LINKSETUP" -> startLinkSetup()
            "REELS" -> reelsLauncher.launch(Intent(this, ReelsActivity::class.java))
        }
        // Refresh after coming back from the player (new history / subscriptions).
        if (tab != Tab.SEARCH) show(tab)
    }

    /** Each tab's scroll position, so switching back lands where you were (not at the top). */
    private val tabScroll = HashMap<Tab, android.os.Parcelable?>()

    private fun show(newTab: Tab) {
        val results = findViewById<RecyclerView>(R.id.results)
        if (tab != Tab.SEARCH && adapter.itemCount > 0) tabScroll[tab] = results.layoutManager?.onSaveInstanceState()
        tab = newTab
        homeTab.alpha = if (tab == Tab.HOME) 1f else 0.5f
        subsTab.alpha = if (tab == Tab.SUBS) 1f else 0.5f
        historyTab.alpha = if (tab == Tab.HISTORY) 1f else 0.5f
        savedTab.alpha = if (tab == Tab.SAVED) 1f else 0.5f
        when (tab) {
            Tab.SAVED -> {
                val name = openPlaylist ?: Library.WATCH_LATER.also { openPlaylist = it }
                setItems(Library.playlist(this, name), "$name is empty.\nTap ＋ under a video to save it.\nLong-press a video here to remove it.")
            }
            Tab.HISTORY -> setItems(Library.history(this), "No history yet.\nLong-press History to clear it.")
            Tab.HOME -> loadHome()
            Tab.SUBS -> loadFeed()
            Tab.SEARCH -> Unit
        }
        // Shown straight from memory: put the list back where it was.
        if (adapter.itemCount > 0) tabScroll[newTab]?.let { results.layoutManager?.onRestoreInstanceState(it) }
    }

    /**
     * Refreshes a list in the background without a spinner or an empty screen. The new list is
     * shown only if you're still on that tab and at the top; otherwise it's ready for next time.
     */
    private var refreshing = HashSet<Tab>()
    private fun refreshQuietly(forTab: Tab, emptyText: String, onLoaded: (List<Video>) -> Unit, task: () -> List<Video>) {
        if (!refreshing.add(forTab)) return
        thread {
            val result = runCatching(task)
            runOnUiThread {
                refreshing.remove(forTab)
                if (isDestroyed) return@runOnUiThread
                val fresh = result.getOrNull()?.takeIf { it.isNotEmpty() } ?: return@runOnUiThread
                onLoaded(fresh)
                val results = findViewById<RecyclerView>(R.id.results)
                if (tab == forTab && !results.canScrollVertically(-1)) setItems(fresh, emptyText)
            }
        }
    }

    private var homeCache: List<Video>? = null
    private var homeTime = 0L

    /**
     * Home: what's trending on YouTube, mixed with videos related to recent uploads
     * of your subscribed channels ("for you"). Cached for 10 minutes.
     */
    private fun loadHome() {
        val cached = homeCache
        if (cached != null) {
            setItems(cached, "Nothing to show.")
            if (System.currentTimeMillis() - homeTime < 10 * 60_000) return
        }
        // Home = discovery: videos related to what you watch and follow, plus trending,
        // but never uploads from channels you're subscribed to (those are in Subs).
        val subs = Library.subscriptions(this)
        val subUrls = subs.map { it.url }.toSet()
        val historySeeds = Library.history(this).take(30).shuffled().take(3).map { it.url }
        val subSeeds = subs.shuffled().take(3)
        val homeTask: () -> List<Video> = {
            val pool = Executors.newFixedThreadPool(6)
            try {
                fun related(url: String) = StreamInfo.getInfo(ServiceList.YouTube, url).relatedItems
                    .filterIsInstance<StreamInfoItem>().take(15).map { it.toVideo() }
                val kiosks = ServiceList.YouTube.kioskList
                val trending = kiosks.availableKiosks.filter { it != "live" }.map { id ->
                    Callable {
                        runCatching {
                            val ex = kiosks.getExtractorById(id, null)
                            ex.fetchPage()
                            ex.initialPage.items.filterIsInstance<StreamInfoItem>().take(15).map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }
                val fromHistory = historySeeds.map { url -> Callable { runCatching { related(url) }.getOrDefault(emptyList()) } }
                val fromSubs = subSeeds.map { ch ->
                    Callable {
                        runCatching {
                            val feed = ServiceList.YouTube.getFeedExtractor(ch.url)
                            feed.fetchPage()
                            val seed = feed.initialPage.items.filterIsInstance<StreamInfoItem>().take(5).randomOrNull()
                                ?: return@runCatching emptyList<Video>()
                            related(seed.url)
                        }.getOrDefault(emptyList())
                    }
                }
                val forYouItems = pool.invokeAll(fromHistory + fromSubs).flatMap { it.get() }.shuffled()
                var trendingItems = pool.invokeAll(trending).flatMap { it.get() }.shuffled()
                if (trendingItems.isEmpty() && forYouItems.size < 20) {
                    // No trending page available: fall back to popular searches.
                    trendingItems = runCatching {
                        val ex = ServiceList.YouTube.getSearchExtractor("popular videos today")
                        ex.fetchPage()
                        ex.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
                    }.getOrDefault(emptyList())
                }
                val watched = Library.history(this).take(50).mapNotNull { YoutubeLink.parse(it.url)?.id }.toSet()
                // Alternate "for you" and trending, like a home feed.
                val mixed = mutableListOf<Video>()
                val a = forYouItems.iterator()
                val b = trendingItems.iterator()
                while (a.hasNext() || b.hasNext()) {
                    if (a.hasNext()) mixed += a.next()
                    if (a.hasNext()) mixed += a.next()
                    if (b.hasNext()) mixed += b.next()
                }
                mixed.filter { it.uploaderUrl == null || it.uploaderUrl !in subUrls }
                    .filterNot { Library.isHidden(this, it) }
                    .filter { YoutubeLink.parse(it.url)?.id !in watched }
                    .distinctBy { YoutubeLink.parse(it.url)?.id ?: it.url }
                    .take(150)
            } finally {
                pool.shutdown()
            }
        }
        val save: (List<Video>) -> Unit = { homeCache = it; homeTime = System.currentTimeMillis() }
        if (cached != null) refreshQuietly(Tab.HOME, "Nothing to show.", save, homeTask)
        else load(emptyText = "Nothing to show. Try again later.", onLoaded = save, task = homeTask)
    }

    private var feedCache: List<Video>? = null
    private var feedKey: List<Channel>? = null
    private var feedTime = 0L

    private fun loadFeed() {
        val subs = Library.subscriptions(this)
        if (subs.isEmpty()) {
            setItems(emptyList(), "No subscriptions yet.\nOpen a video and tap Subscribe.")
            return
        }
        // Reuse the feed for 10 minutes unless subscriptions changed.
        val cached = feedCache
        val save: (List<Video>) -> Unit = { feedCache = it; feedKey = subs; feedTime = System.currentTimeMillis() }
        if (cached != null && feedKey == subs) {
            // Show the last feed at once; if it's older than 10 minutes, refresh it quietly.
            setItems(cached, "No new videos.")
            if (System.currentTimeMillis() - feedTime >= 10 * 60_000)
                refreshQuietly(Tab.SUBS, "No new videos.", save) { fetchFeed(subs) }
            return
        }
        load(emptyText = "No new videos.", onLoaded = save) { fetchFeed(subs) }
    }

    /** Loads Subs and Reels in the background after start, so the first swipe there is instant. */
    private fun warmUp() {
        ReelsActivity.warm(this)
        val subs = Library.subscriptions(this)
        if (subs.isEmpty() || feedCache != null) return
        kotlin.concurrent.thread {
            val feed = fetchFeed(subs)
            runOnUiThread {
                if (isDestroyed || feedCache != null || feed.isEmpty()) return@runOnUiThread
                feedCache = feed; feedKey = subs; feedTime = System.currentTimeMillis()
            }
        }
    }

    private fun fetchFeed(subs: List<Channel>): List<Video> {
        return run {
            val pool = Executors.newFixedThreadPool(6)
            try {
                pool.invokeAll(subs.map { ch ->
                    Callable {
                        runCatching {
                            val feed = ServiceList.YouTube.getFeedExtractor(ch.url)
                            feed.fetchPage()
                            feed.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }).flatMap { it.get() }.sortedByDescending { it.date }.take(150)
            } finally {
                pool.shutdown()
            }
        }
    }

    private fun runSearch(query: String) {
        if (query.isEmpty()) return
        if (openPastedLink(query)) return
        tab = Tab.SEARCH
        homeTab.alpha = 0.5f
        subsTab.alpha = 0.5f
        historyTab.alpha = 0.5f
        savedTab.alpha = 0.5f
        load(emptyText = "No results.") {
            val extractor = ServiceList.YouTube.getSearchExtractor(query)
            extractor.fetchPage()
            extractor.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
        }
    }

    private fun load(emptyText: String, onLoaded: (List<Video>) -> Unit = {}, task: () -> List<Video>) {
        val id = ++loadId
        loading.visibility = View.VISIBLE
        empty.visibility = View.GONE
        thread {
            val result = runCatching(task)
            runOnUiThread {
                if (isDestroyed || id != loadId) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess {
                    onLoaded(it)
                    setItems(it, emptyText)
                }
                    .onFailure {
                        ErrorLog.add(this, "Loading list", it)
                        setItems(emptyList(), "Couldn't load: ${ErrorLog.reason(it)}\n\n⚙ → Settings categories → Error monitoring has a connection test and a report to copy.")
                    }
            }
        }
    }

    private fun setItems(items: List<Video>, emptyText: String) {
        loadId++
        loading.visibility = View.GONE
        adapter.submit(items)
        empty.text = emptyText
        empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
    }
}

class VideoAdapter(private val onLongClick: (Video) -> Unit = {}, private val onClick: (Video) -> Unit) :
    RecyclerView.Adapter<VideoAdapter.Holder>() {
    private var items: List<Video> = emptyList()
    /** Lets the screen showing this list refresh its own Subscribe button. */
    var onSubscribeChanged: (() -> Unit)? = null

    /** Called after ⊘ on a card, so the screen can drop it from its own cached lists. */
    var onHidden: (() -> Unit)? = null
    private var appContext: android.content.Context? = null

    fun submit(newItems: List<Video>) {
        val ctx = appContext
        val next = if (ctx == null) newItems else newItems.filterNot { Library.isHidden(ctx, it) }
        val old = items
        items = next
        // A different list (new tab or search): plain redraw, nothing to animate.
        if (old.isEmpty() || next.isEmpty() || old[0].url != next[0].url) {
            notifyDataSetChanged()
            return
        }
        // Same list grown or trimmed (next page, ⊘ on a card): only changed rows are rebound.
        androidx.recyclerview.widget.DiffUtil.calculateDiff(object : androidx.recyclerview.widget.DiffUtil.Callback() {
            override fun getOldListSize() = old.size
            override fun getNewListSize() = next.size
            override fun areItemsTheSame(o: Int, n: Int) = old[o].url == next[n].url
            override fun areContentsTheSame(o: Int, n: Int) = old[o] == next[n]
        }, false).dispatchUpdatesTo(this)
        // Subscribe/hidden state may have changed elsewhere: refresh the visible cards in place
        // (with a payload: no fade animation and the thumbnail is not loaded again).
        if (next.isNotEmpty()) notifyItemRangeChanged(0, next.size, REFRESH)
    }

    companion object { private const val REFRESH = "refresh" }

    override fun onAttachedToRecyclerView(recyclerView: RecyclerView) {
        appContext = recyclerView.context.applicationContext
    }

    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val thumb: ImageView = view.findViewById(R.id.thumb)
        val title: TextView = view.findViewById(R.id.title)
        val meta: TextView = view.findViewById(R.id.meta)
        val subscribe: TextView = view.findViewById(R.id.itemSubscribe)
        val share: TextView = view.findViewById(R.id.itemShare)
        val nope: TextView = view.findViewById(R.id.itemNope)
        val buttons: View = view.findViewById(R.id.itemButtons)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(LayoutInflater.from(parent.context).inflate(R.layout.item_video, parent, false).apply {
            clipToOutline = true // thumbnail follows the card's rounded corners
        })

    override fun getItemCount() = items.size

    override fun onBindViewHolder(holder: Holder, position: Int) = bind(holder, position, withThumb = true)

    /** A refresh (payload) only updates text and buttons; the thumbnail stays as it is. */
    override fun onBindViewHolder(holder: Holder, position: Int, payloads: MutableList<Any>) =
        bind(holder, position, withThumb = payloads.isEmpty())

    private fun bind(holder: Holder, position: Int, withThumb: Boolean) {
        val item = items[position]
        holder.title.text = item.title
        val ctx0 = holder.itemView.context
        holder.meta.text = listOfNotNull(
            item.uploader,
            formatDuration(item.duration).takeIf { Prefs.on(ctx0, Prefs.SHOW_LENGTH) },
            Prefs.dateText(item.date)?.substringBefore(" · ").takeIf { Prefs.on(ctx0, Prefs.SHOW_DATE) },
        ).joinToString(" · ")
        val buttons = Prefs.on(ctx0, Prefs.CARD_BUTTONS)
        holder.buttons.visibility = if (buttons) View.VISIBLE else View.GONE
        holder.nope.visibility = if (buttons && Prefs.on(ctx0, Prefs.NOPE)) View.VISIBLE else View.GONE
        holder.share.visibility = if (buttons && Prefs.on(ctx0, Prefs.SHARE)) View.VISIBLE else View.GONE
        if (withThumb) holder.thumb.load(item.thumb)
        holder.itemView.setOnClickListener { onClick(item) }
        holder.itemView.setOnLongClickListener { onLongClick(item); true }
        holder.share.setOnClickListener { shareVideo(it.context, item.url, item.title) }
        holder.nope.setOnClickListener { v ->
            Library.notInterested(v.context, item.url, item.uploaderUrl, item.uploader)
            submit(items)
            android.widget.Toast.makeText(v.context, "Not interested: you'll see less like this", android.widget.Toast.LENGTH_SHORT).show()
            onHidden?.invoke()
        }
        val channelUrl = item.uploaderUrl
        if (channelUrl.isNullOrEmpty() || !buttons) {
            holder.subscribe.visibility = View.GONE
        } else {
            val ctx = holder.itemView.context
            fun render(subscribed: Boolean) {
                holder.subscribe.text = if (subscribed) "Subscribed" else "Subscribe"
                holder.subscribe.setBackgroundResource(if (subscribed) R.drawable.pill_subscribed else R.drawable.pill_subscribe)
            }
            render(Library.isSubscribed(ctx, channelUrl, item.uploader))
            holder.subscribe.visibility = View.VISIBLE
            holder.subscribe.setOnClickListener {
                Library.toggleSubscription(ctx, Channel(channelUrl, item.uploader ?: channelUrl))
                notifyDataSetChanged() // every card of this channel updates, not just this one
                onSubscribeChanged?.invoke()
            }
        }
    }

    private fun formatDuration(seconds: Long): String? {
        if (seconds <= 0) return null
        val h = seconds / 3600
        val m = (seconds % 3600) / 60
        val s = seconds % 60
        return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
    }
}
