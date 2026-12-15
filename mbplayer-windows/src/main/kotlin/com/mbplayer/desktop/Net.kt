package com.mbplayer.desktop

import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.channel.ChannelInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabs
import org.schabi.newpipe.extractor.downloader.Downloader
import org.schabi.newpipe.extractor.downloader.Request
import org.schabi.newpipe.extractor.downloader.Response
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

const val USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0"

val http: OkHttpClient = OkHttpClient.Builder().readTimeout(30, TimeUnit.SECONDS).build()

/** Bridges NewPipeExtractor's HTTP calls to OkHttp. */
object OkDownloader : Downloader() {
    override fun execute(request: Request): Response {
        val body = request.dataToSend()?.toRequestBody()
        val builder = okhttp3.Request.Builder()
            .method(request.httpMethod(), body)
            .url(request.url())
            .addHeader("User-Agent", USER_AGENT)
        request.headers().forEach { (name, values) ->
            builder.removeHeader(name)
            values.forEach { builder.addHeader(name, it) }
        }
        http.newCall(builder.build()).execute().use { resp ->
            if (resp.code == 429) throw ReCaptchaException("reCaptcha challenge", request.url())
            return Response(resp.code, resp.message, resp.headers.toMultimap(), resp.body?.string(), resp.request.url.toString())
        }
    }
}

fun StreamInfoItem.toVideo() = Video(
    url = url,
    title = name,
    uploader = uploaderName,
    thumb = (thumbnails.filter { it.height in 180..480 }.minByOrNull { it.height } ?: thumbnails.maxByOrNull { it.height })?.url,
    duration = duration,
    date = runCatching { uploadDate?.instant?.toEpochMilli() }.getOrNull() ?: 0L,
    uploaderUrl = uploaderUrl,
)

/** All YouTube reads, run on a background thread by the caller. */
object YT {
    fun init() = NewPipe.init(OkDownloader)

    fun search(query: String): List<Video> {
        val ex = ServiceList.YouTube.getSearchExtractor(query)
        ex.fetchPage()
        return ex.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
    }

    fun channel(url: String): Pair<String, List<Video>> {
        val info = ChannelInfo.getInfo(ServiceList.YouTube, url)
        val tab = info.tabs.firstOrNull { ChannelTabs.VIDEOS in it.contentFilters } ?: info.tabs.first()
        val items = ChannelTabInfo.getInfo(ServiceList.YouTube, tab).relatedItems
        return info.name to items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
    }

    /** Newest uploads of all subscribed channels (RSS feeds, fetched in parallel). */
    fun feed(subs: List<Channel>): List<Video> {
        val pool = Executors.newFixedThreadPool(6)
        try {
            return pool.invokeAll(subs.map { ch ->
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

    /** SponsorBlock segments (start, end) in seconds: sponsor, self-promo and "subscribe" reminders. */
    fun sponsorSegments(videoId: String): List<Pair<Double, Double>> = runCatching {
        val cats = java.net.URLEncoder.encode("[\"sponsor\",\"selfpromo\",\"interaction\"]", "UTF-8")
        val req = okhttp3.Request.Builder()
            .url("https://sponsor.ajay.app/api/skipSegments?videoID=$videoId&categories=$cats").build()
        http.newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) return emptyList()
            val arr = org.json.JSONArray(resp.body!!.string())
            List(arr.length()) {
                val s = arr.getJSONObject(it).getJSONArray("segment")
                s.getDouble(0) to s.getDouble(1)
            }
        }
    }.getOrDefault(emptyList())
}

fun videoId(url: String): String? =
    Regex("(?:v=|youtu\\.be/|/shorts/|/live/|/embed/)([\\w-]{11})").find(url)?.groupValues?.get(1)
