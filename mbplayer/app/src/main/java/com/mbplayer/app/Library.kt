package com.mbplayer.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.stream.StreamInfoItem

data class Video(
    val url: String,
    val title: String,
    val uploader: String?,
    val thumb: String?,
    val duration: Long,
    val date: Long = 0L,
    val uploaderUrl: String? = null,
)

data class Channel(val url: String, val name: String)

fun StreamInfoItem.toVideo() = Video(
    url = url,
    title = name,
    uploader = uploaderName,
    thumb = thumbnails.maxByOrNull { it.height }?.url,
    duration = duration,
    date = runCatching { uploadDate?.instant?.toEpochMilli() }.getOrNull() ?: 0L,
    uploaderUrl = uploaderUrl,
)

/** Subscriptions and watch history, stored only on this phone. */
object Library {
    private const val MAX_HISTORY = 200
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("library", Context.MODE_PRIVATE)

    fun history(ctx: Context): List<Video> =
        read(ctx, "history").map {
            Video(it.getString("url"), it.getString("title"), it.optString("uploader").ifEmpty { null },
                it.optString("thumb").ifEmpty { null }, it.optLong("duration"),
                uploaderUrl = it.optString("uploaderUrl").ifEmpty { null })
        }

    fun addToHistory(ctx: Context, v: Video) {
        val list = listOf(v) + history(ctx).filter { it.url != v.url }
        write(ctx, "history", list.take(MAX_HISTORY).map {
            JSONObject().put("url", it.url).put("title", it.title).put("uploader", it.uploader ?: "")
                .put("thumb", it.thumb ?: "").put("duration", it.duration).put("uploaderUrl", it.uploaderUrl ?: "")
        })
    }

    fun clearHistory(ctx: Context) = write(ctx, "history", emptyList())

    fun subscriptions(ctx: Context): List<Channel> =
        read(ctx, "subs").map { Channel(it.getString("url"), it.getString("name")) }

    fun isSubscribed(ctx: Context, url: String) = subscriptions(ctx).any { it.url == url }

    fun toggleSubscription(ctx: Context, channel: Channel): Boolean {
        val subs = subscriptions(ctx)
        val subscribed = subs.none { it.url == channel.url }
        val updated = if (subscribed) subs + channel else subs.filter { it.url != channel.url }
        write(ctx, "subs", updated.map { JSONObject().put("url", it.url).put("name", it.name) })
        return subscribed
    }

    /** Backup file contents: subscriptions + history as JSON. */
    fun exportJson(ctx: Context): String = JSONObject()
        .put("app", "MBplayer")
        .put("subs", JSONArray(read(ctx, "subs")))
        .put("history", JSONArray(read(ctx, "history")))
        .toString(2)

    /** Merges a backup into what is already on the phone. Returns (subs, videos) counts. */
    fun importJson(ctx: Context, json: String): Pair<Int, Int> {
        val root = JSONObject(json)
        val subsArr = root.optJSONArray("subs") ?: JSONArray()
        val histArr = root.optJSONArray("history") ?: JSONArray()
        val subs = read(ctx, "subs").toMutableList()
        val known = subs.map { it.getString("url") }.toMutableSet()
        for (i in 0 until subsArr.length()) {
            val o = subsArr.getJSONObject(i)
            if (known.add(o.getString("url"))) subs += o
        }
        val history = read(ctx, "history").toMutableList()
        val seen = history.map { it.getString("url") }.toMutableSet()
        for (i in 0 until histArr.length()) {
            val o = histArr.getJSONObject(i)
            if (seen.add(o.getString("url"))) history += o
        }
        write(ctx, "subs", subs)
        write(ctx, "history", history.take(MAX_HISTORY))
        return subsArr.length() to histArr.length()
    }

    private fun read(ctx: Context, key: String): List<JSONObject> {
        val arr = JSONArray(prefs(ctx).getString(key, "[]"))
        return List(arr.length()) { arr.getJSONObject(it) }
    }

    private fun write(ctx: Context, key: String, items: List<JSONObject>) =
        prefs(ctx).edit().putString(key, JSONArray(items).toString()).apply()
}
