package com.mbplayer.app

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import org.schabi.newpipe.extractor.Page
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.channel.ChannelInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabs
import org.schabi.newpipe.extractor.linkhandler.ListLinkHandler
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import kotlin.concurrent.thread

/** A channel's videos, newest first, loading more as you scroll. */
class ChannelActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_URL = "channel_url"
        const val EXTRA_NAME = "channel_name"

        private val channelPath = Regex("https?://(?:www\\.|m\\.)?youtube\\.com/(@[^/?#\\s]+|channel/[^/?#\\s]+|c/[^/?#\\s]+|user/[^/?#\\s]+)")

        /** "…youtube.com/@name?si=…" (also channel/, c/, user/) → plain channel URL, else null. */
        fun channelLink(text: String?): String? =
            text?.let { channelPath.find(it) }?.let { "https://www.youtube.com/" + it.groupValues[1] }
        private const val MAX_POPULAR = 1000
    }

    private val adapter = VideoAdapter { item ->
        InfoCache.prefetch(item.url)
        startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, item.url))
    }
    private val items = mutableListOf<Video>()
    private val all = mutableListOf<StreamInfoItem>() // in the channel's order (newest first)
    private var popular = false
    private var tab: ListLinkHandler? = null
    private var nextPage: Page? = null
    private var loading = false

    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        findViewById<RecyclerView>(R.id.channelVideos).useVideoGrid()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_channel)
        // From inside the app, or a channel link opened from WhatsApp/browser (m.youtube.com/@name…).
        var url = intent.getStringExtra(EXTRA_URL)
            ?: channelLink(intent.dataString ?: intent.getStringExtra(Intent.EXTRA_TEXT))
            ?: return finish()
        var name = intent.getStringExtra(EXTRA_NAME) ?: ""
        findViewById<TextView>(R.id.channelTitle).text = name

        val subscribe = findViewById<TextView>(R.id.channelSubscribe)
        fun render(subscribed: Boolean) {
            subscribe.text = if (subscribed) "Subscribed" else "Subscribe"
            subscribe.setBackgroundResource(if (subscribed) R.drawable.pill_subscribed else R.drawable.pill_subscribe)
        }
        render(Library.isSubscribed(this, url, name))
        subscribe.setOnClickListener { render(Library.toggleSubscription(this, Channel(url, name))) }

        val list = findViewById<RecyclerView>(R.id.channelVideos)
        val layout = list.useVideoGrid()
        list.adapter = adapter
        list.addOnScrollListener(object : RecyclerView.OnScrollListener() {
            override fun onScrolled(rv: RecyclerView, dx: Int, dy: Int) {
                if (layout.findLastVisibleItemPosition() >= items.size - 3) loadMore()
            }
        })

        findViewById<TextView>(R.id.sortLatest).setOnClickListener { setSort(false) }
        findViewById<TextView>(R.id.sortPopular).setOnClickListener { setSort(true) }

        val progress = findViewById<ProgressBar>(R.id.channelLoading)
        val status = findViewById<TextView>(R.id.channelEmpty)
        loading = true
        thread {
            val result = runCatching {
                val info = ChannelInfo.getInfo(ServiceList.YouTube, url)
                val videos = info.tabs.firstOrNull { ChannelTabs.VIDEOS in it.contentFilters } ?: info.tabs.first()
                val tabInfo = ChannelTabInfo.getInfo(ServiceList.YouTube, videos)
                url = info.url ?: url
                Triple(videos, tabInfo, info.name)
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading = false
                progress.visibility = View.GONE
                result.onSuccess { (videos, tabInfo, channelName) ->
                    if (!channelName.isNullOrEmpty()) {
                        findViewById<TextView>(R.id.channelTitle).text = channelName
                        name = channelName
                        render(Library.isSubscribed(this, url, name))
                    }
                    tab = videos
                    nextPage = tabInfo.nextPage
                    add(tabInfo.relatedItems.filterIsInstance<StreamInfoItem>())
                    if (items.isEmpty()) {
                        status.text = "No videos"
                        status.visibility = View.VISIBLE
                    }
                }.onFailure {
                    status.text = "Couldn't load channel: ${it.message}"
                    status.visibility = View.VISIBLE
                }
            }
        }
    }

    private fun add(newItems: List<StreamInfoItem>) {
        all += newItems
        render()
    }

    private fun render() {
        items.clear()
        items += (if (popular) all.sortedByDescending { it.viewCount } else all).map { it.toVideo() }
        adapter.submit(items.toList())
    }

    /**
     * Most popular: YouTube's own "Popular" sort isn't available to other apps, so this goes
     * through the channel's whole upload list (up to 1,000 videos) and sorts it by views,
     * updating the list as pages arrive.
     */
    private fun setSort(byViews: Boolean) {
        if (popular == byViews) return
        popular = byViews
        findViewById<TextView>(R.id.sortLatest).alpha = if (byViews) 0.5f else 1f
        findViewById<TextView>(R.id.sortPopular).alpha = if (byViews) 1f else 0.5f
        render()
        findViewById<RecyclerView>(R.id.channelVideos).scrollToPosition(0)
        if (byViews) loadAllForPopular()
    }

    private fun loadAllForPopular() {
        val handler = tab ?: return
        if (loading || nextPage == null || all.size >= MAX_POPULAR) return
        loading = true
        val status = findViewById<TextView>(R.id.sortPopular)
        thread {
            var page = nextPage
            while (all.size < MAX_POPULAR && !isDestroyed && popular) {
                val p = page ?: break
                val result = runCatching { ChannelTabInfo.getMoreItems(ServiceList.YouTube, handler, p) }.getOrNull()
                    ?: break
                page = if (result.hasNextPage()) result.nextPage else null
                val got = result.items.filterIsInstance<StreamInfoItem>()
                val endPage = page
                runOnUiThread {
                    if (isDestroyed) return@runOnUiThread
                    nextPage = endPage
                    all += got
                    if (popular) {
                        // Keep the top of the list in place while it grows.
                        render()
                        status.text = if (endPage != null) "Most popular (${all.size}…)" else "Most popular"
                    }
                }
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading = false
                status.text = "Most popular"
            }
        }
    }

    private fun loadMore() {
        if (popular) return // the sorted list doesn't grow while you scroll
        val page = nextPage ?: return
        val handler = tab ?: return
        if (loading) return
        loading = true
        thread {
            val result = runCatching { ChannelTabInfo.getMoreItems(ServiceList.YouTube, handler, page) }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading = false
                result.onSuccess {
                    nextPage = if (it.hasNextPage()) it.nextPage else null
                    add(it.items.filterIsInstance<StreamInfoItem>())
                }.onFailure { nextPage = null }
            }
        }
    }
}
