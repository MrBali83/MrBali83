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
    }

    private val adapter = VideoAdapter { item ->
        startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, item.url))
    }
    private val items = mutableListOf<Video>()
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
        val url = intent.getStringExtra(EXTRA_URL) ?: return finish()
        val name = intent.getStringExtra(EXTRA_NAME) ?: ""
        findViewById<TextView>(R.id.channelTitle).text = name

        val subscribe = findViewById<TextView>(R.id.channelSubscribe)
        fun render(subscribed: Boolean) {
            subscribe.text = if (subscribed) "Subscribed" else "Subscribe"
            subscribe.setBackgroundColor(if (subscribed) 0xFF272727.toInt() else 0xFFE53935.toInt())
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

        val progress = findViewById<ProgressBar>(R.id.channelLoading)
        val status = findViewById<TextView>(R.id.channelEmpty)
        loading = true
        thread {
            val result = runCatching {
                val info = ChannelInfo.getInfo(ServiceList.YouTube, url)
                val videos = info.tabs.firstOrNull { ChannelTabs.VIDEOS in it.contentFilters } ?: info.tabs.first()
                val tabInfo = ChannelTabInfo.getInfo(ServiceList.YouTube, videos)
                Triple(videos, tabInfo, info.name)
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading = false
                progress.visibility = View.GONE
                result.onSuccess { (videos, tabInfo, channelName) ->
                    if (!channelName.isNullOrEmpty()) findViewById<TextView>(R.id.channelTitle).text = channelName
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
        items += newItems.map { it.toVideo() }
        adapter.submit(items.toList())
    }

    private fun loadMore() {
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
