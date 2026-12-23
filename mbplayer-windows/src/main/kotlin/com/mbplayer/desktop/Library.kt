package com.mbplayer.desktop

import org.json.JSONArray
import org.json.JSONObject
import java.io.File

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

/**
 * Subscriptions, history and settings, kept in one JSON file on this PC
 * (same format as the phone app's backup, so a phone backup can be imported).
 */
object Library {
    private const val MAX_HISTORY = 200
    private val dir = File(System.getenv("APPDATA") ?: System.getProperty("user.home"), "MBplayer").apply { mkdirs() }
    private val file = File(dir, "library.json")
    private val root: JSONObject = runCatching { JSONObject(file.readText()) }.getOrElse { JSONObject() }

    private fun arr(key: String): List<JSONObject> {
        val a = root.optJSONArray(key) ?: JSONArray()
        return List(a.length()) { a.getJSONObject(it) }
    }

    @Synchronized
    private fun save() {
        root.put("app", "MBplayer")
        val tmp = File(dir, "library.json.tmp")
        tmp.writeText(root.toString(2))
        if (!tmp.renameTo(file)) { file.delete(); tmp.renameTo(file) }
    }

    private fun videoJson(v: Video) = JSONObject().put("url", v.url).put("title", v.title).put("uploader", v.uploader ?: "")
        .put("thumb", v.thumb ?: "").put("duration", v.duration).put("uploaderUrl", v.uploaderUrl ?: "")

    private fun videoFrom(o: JSONObject) = Video(o.getString("url"), o.getString("title"),
        o.optString("uploader").ifEmpty { null }, o.optString("thumb").ifEmpty { null }, o.optLong("duration"),
        uploaderUrl = o.optString("uploaderUrl").ifEmpty { null })

    fun subscriptions(): List<Channel> = arr("subs").map { Channel(it.getString("url"), it.getString("name")) }

    private fun channelKey(url: String) =
        Regex("/channel/(UC[\\w-]{22})").find(url)?.groupValues?.get(1) ?: url.trimEnd('/').substringAfter("youtube.com").lowercase()

    fun isSubscribed(url: String, name: String?): Boolean = subscriptions().any {
        channelKey(it.url) == channelKey(url) || (!name.isNullOrBlank() && it.name.trim().equals(name.trim(), true))
    }

    /** Returns true if now subscribed. */
    @Synchronized
    fun toggleSubscription(ch: Channel): Boolean {
        val subs = subscriptions()
        fun same(c: Channel) = channelKey(c.url) == channelKey(ch.url) || c.name.trim().equals(ch.name.trim(), true)
        val subscribed = subs.none(::same)
        val updated = if (subscribed) subs + ch else subs.filterNot(::same)
        root.put("subs", JSONArray(updated.map { JSONObject().put("url", it.url).put("name", it.name) }))
        save()
        return subscribed
    }

    fun history(): List<Video> = arr("history").map(::videoFrom)

    @Synchronized
    fun addToHistory(v: Video) {
        val list = listOf(v) + history().filter { it.url != v.url }
        root.put("history", JSONArray(list.take(MAX_HISTORY).map(::videoJson)))
        save()
    }

    @Synchronized
    fun clearHistory() { root.put("history", JSONArray()); save() }

    var sponsorBlock: Boolean
        get() = root.optJSONObject("settings")?.optBoolean("sponsorblock", true) ?: true
        set(v) { setting("sponsorblock", v) }

    var maxHeight: Int
        get() = root.optJSONObject("settings")?.optInt("maxHeight", 1080) ?: 1080
        set(v) { setting("maxHeight", v) }

    @Synchronized
    private fun setting(key: String, value: Any) {
        val s = root.optJSONObject("settings") ?: JSONObject().also { root.put("settings", it) }
        s.put(key, value)
        save()
    }

    /** Merges a phone (or PC) backup file. Returns (subscriptions, videos) found in it. */
    @Synchronized
    fun importJson(json: String): Pair<Int, Int> {
        val other = JSONObject(json)
        val subsArr = other.optJSONArray("subs") ?: JSONArray()
        val histArr = other.optJSONArray("history") ?: JSONArray()
        val subs = arr("subs").toMutableList()
        val known = subs.map { it.getString("url") }.toMutableSet()
        for (i in 0 until subsArr.length()) subsArr.getJSONObject(i).let { if (known.add(it.getString("url"))) subs += it }
        val hist = arr("history").toMutableList()
        val seen = hist.map { it.getString("url") }.toMutableSet()
        for (i in 0 until histArr.length()) histArr.getJSONObject(i).let { if (seen.add(it.getString("url"))) hist += it }
        root.put("subs", JSONArray(subs))
        root.put("history", JSONArray(hist.take(MAX_HISTORY)))
        other.optJSONArray("playlists")?.let { if (!root.has("playlists")) root.put("playlists", it) }
        save()
        return subsArr.length() to histArr.length()
    }

    fun exportJson(): String = JSONObject()
        .put("app", "MBplayer")
        .put("subs", root.optJSONArray("subs") ?: JSONArray())
        .put("history", root.optJSONArray("history") ?: JSONArray())
        .put("playlists", root.optJSONArray("playlists") ?: JSONArray())
        .toString(2)
}
