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

/** Opens Android's share menu with the video's YouTube link. */
fun shareVideo(ctx: Context, url: String, title: String?) {
    val link = YoutubeLink.parse(url)?.let { if (url.contains("/shorts/")) "https://youtube.com/shorts/${it.id}" else "https://youtu.be/${it.id}" } ?: url
    val text = if (title.isNullOrBlank()) link else "$title\n$link"
    val send = android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain")
        .putExtra(android.content.Intent.EXTRA_TEXT, text)
    ctx.startActivity(android.content.Intent.createChooser(send, "Share video")
        .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
}

fun StreamInfoItem.toVideo() = Video(
    url = url,
    title = name,
    uploader = uploaderName,
    // ~720px-wide preview: sharp on phones and tablet grids, lighter than the 1280px one
    // (images are scaled to the card's size in memory).
    thumb = (thumbnails.filter { it.height in 380..560 }.minByOrNull { it.height }
        ?: thumbnails.filter { it.height < 380 }.maxByOrNull { it.height }
        ?: thumbnails.minByOrNull { it.height })?.url,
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

    // Where you stopped watching each video, so it continues from there next time.
    private fun positions(ctx: Context) = ctx.getSharedPreferences("positions", Context.MODE_PRIVATE)

    fun savedPosition(ctx: Context, url: String): Long =
        YoutubeLink.parse(url)?.id?.let { positions(ctx).getLong(it, 0L) } ?: 0L

    /** Forgets the spot near the start or the end (a finished video starts over). */
    fun savePosition(ctx: Context, url: String, ms: Long, duration: Long) {
        val id = YoutubeLink.parse(url)?.id ?: return
        val done = ms < 10_000 || (duration > 0 && ms > duration - 20_000)
        positions(ctx).edit().apply { if (done) remove(id) else putLong(id, ms) }.apply()
        prefs(ctx).edit().putLong("changed_at", System.currentTimeMillis()).apply()
    }

    fun subscriptions(ctx: Context): List<Channel> =
        read(ctx, "subs").map { Channel(it.getString("url"), it.getString("name")) }

    /** Same channel even if one link is youtube.com/channel/UC… and the other m.youtube.com/channel/UC…/ */
    private val channelIdRegex = Regex("/channel/(UC[\\w-]{22})")
    private fun channelKey(url: String) =
        channelIdRegex.find(url)?.groupValues?.get(1) ?: url.trimEnd('/').substringAfter("youtube.com").lowercase()

    /**
     * Matches by channel link, or by channel name when the link comes in another form
     * (youtube.com/@handle vs youtube.com/channel/UC…), so every button agrees.
     */
    fun isSubscribed(ctx: Context, url: String, name: String? = null): Boolean {
        val keys = subKeys ?: subscriptions(ctx).map { channelKey(it.url) }.toSet().also { subKeys = it }
        if (channelKey(url) in keys) return true
        if (name.isNullOrBlank()) return false
        val names = subNames ?: subscriptions(ctx).map { nameKey(it.name) }.toSet().also { subNames = it }
        return nameKey(name) in names
    }

    private fun nameKey(name: String) = name.trim().lowercase()

    fun toggleSubscription(ctx: Context, channel: Channel): Boolean {
        val subs = subscriptions(ctx)
        val key = channelKey(channel.url)
        val name = nameKey(channel.name)
        fun same(c: Channel) = channelKey(c.url) == key || (name.isNotEmpty() && nameKey(c.name) == name)
        val subscribed = subs.none(::same)
        val updated = if (subscribed) subs + channel else subs.filterNot(::same)
        write(ctx, "subs", updated.map { JSONObject().put("url", it.url).put("name", it.name) })
        return subscribed
    }

    // ---- Watch later + playlists: {"name": ..., "videos": [video json...]} ----

    const val WATCH_LATER = "Watch later"

    private fun videoJson(v: Video) = JSONObject().put("url", v.url).put("title", v.title).put("uploader", v.uploader ?: "")
        .put("thumb", v.thumb ?: "").put("duration", v.duration).put("uploaderUrl", v.uploaderUrl ?: "")

    private fun videoFrom(o: JSONObject) = Video(o.getString("url"), o.getString("title"),
        o.optString("uploader").ifEmpty { null }, o.optString("thumb").ifEmpty { null }, o.optLong("duration"),
        uploaderUrl = o.optString("uploaderUrl").ifEmpty { null })

    private fun lists(ctx: Context): List<JSONObject> {
        val all = read(ctx, "playlists")
        return if (all.any { it.getString("name") == WATCH_LATER }) all
        else listOf(JSONObject().put("name", WATCH_LATER).put("videos", JSONArray())) + all
    }

    /** Playlist names with their video counts, Watch later first. */
    fun playlists(ctx: Context): List<Pair<String, Int>> =
        lists(ctx).map { it.getString("name") to (it.optJSONArray("videos")?.length() ?: 0) }

    fun playlist(ctx: Context, name: String): List<Video> {
        val arr = lists(ctx).firstOrNull { it.getString("name") == name }?.optJSONArray("videos") ?: return emptyList()
        return List(arr.length()) { videoFrom(arr.getJSONObject(it)) }
    }

    /** Adds the video (or creates the playlist). False if it was already in it. */
    fun addToPlaylist(ctx: Context, name: String, v: Video): Boolean {
        val all = lists(ctx).toMutableList()
        var list = all.firstOrNull { it.getString("name") == name }
        if (list == null) {
            list = JSONObject().put("name", name).put("videos", JSONArray())
            all += list
        }
        val videos = playlist(ctx, name)
        if (videos.any { it.url == v.url }) return false
        list.put("videos", JSONArray((videos + v).map(::videoJson)))
        write(ctx, "playlists", all)
        return true
    }

    fun removeFromPlaylist(ctx: Context, name: String, url: String) {
        val all = lists(ctx)
        all.firstOrNull { it.getString("name") == name }
            ?.put("videos", JSONArray(playlist(ctx, name).filter { it.url != url }.map(::videoJson)))
        write(ctx, "playlists", all)
    }

    fun deletePlaylist(ctx: Context, name: String) =
        write(ctx, "playlists", lists(ctx).filter { it.getString("name") != name })

    /** Backup file contents: subscriptions, history and playlists as JSON. */
    fun exportJson(ctx: Context): String = JSONObject()
        .put("app", "MBplayer")
        .put("subs", JSONArray(read(ctx, "subs")))
        .put("history", JSONArray(read(ctx, "history")))
        .put("playlists", JSONArray(read(ctx, "playlists")))
        .put("hidden_ids", JSONArray(prefs(ctx).getStringSet("hidden_ids", emptySet())!!.toList()))
        .put("hidden_channels", JSONArray(prefs(ctx).getStringSet("hidden_channels", emptySet())!!.toList()))
        .put("positions", JSONObject(positions(ctx).all.filterValues { it is Long }))
        .toString(2)

    /** Resume points from a backup or sync: [merge] keeps this phone's own, otherwise replaces them. */
    private fun applyPositions(ctx: Context, root: JSONObject, merge: Boolean) {
        val obj = root.optJSONObject("positions") ?: return
        val p = positions(ctx)
        p.edit().apply {
            if (!merge) clear()
            for (id in obj.keys()) if (!merge || !p.contains(id)) putLong(id, obj.optLong(id))
        }.apply()
    }

    /** Not interested lists from a backup or sync: [merge] adds to this phone's, otherwise replaces them. */
    @Synchronized
    private fun applyHidden(ctx: Context, root: JSONObject, merge: Boolean) {
        fun set(key: String): Set<String>? = root.optJSONArray(key)?.let { a -> List(a.length()) { a.getString(it) }.toSet() }
        val ids = set("hidden_ids") ?: return
        val channels = set("hidden_channels") ?: emptySet()
        val p = prefs(ctx)
        val newIds = if (merge) p.getStringSet("hidden_ids", emptySet())!! + ids else ids
        val newCh = if (merge) p.getStringSet("hidden_channels", emptySet())!! + channels else channels
        p.edit().putStringSet("hidden_ids", newIds).putStringSet("hidden_channels", newCh).apply()
        hiddenIds = null; hiddenChannels = null // reload on next use
    }

    private val SYNCED = setOf("subs", "history", "playlists")

    /** When subscriptions, history or playlists last changed on this phone (for Google sync). */
    fun changedAt(ctx: Context) = prefs(ctx).getLong("changed_at", 0L)

    /** Takes a synced copy as it is (another device removed or added things). */
    fun replaceJson(ctx: Context, json: String) {
        val root = JSONObject(json)
        val before = changedAt(ctx)
        for (key in SYNCED) {
            val arr = root.optJSONArray(key) ?: continue
            write(ctx, key, List(arr.length()) { arr.getJSONObject(it) })
        }
        applyHidden(ctx, root, merge = false)
        applyPositions(ctx, root, merge = false)
        prefs(ctx).edit().putLong("changed_at", before).apply() // not a change made on this phone
    }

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
        root.optJSONArray("playlists")?.let { arr ->
            for (i in 0 until arr.length()) {
                val pl = arr.getJSONObject(i)
                val vids = pl.optJSONArray("videos") ?: continue
                for (j in 0 until vids.length()) addToPlaylist(ctx, pl.getString("name"), videoFrom(vids.getJSONObject(j)))
            }
        }
        applyHidden(ctx, root, merge = true)
        applyPositions(ctx, root, merge = true)
        return subsArr.length() to histArr.length()
    }

    // ---- Not interested: hides the video, and that channel from suggestions (unless you follow it) ----
    private var hiddenIds: MutableSet<String>? = null
    private var hiddenChannels: MutableSet<String>? = null

    @Synchronized
    private fun loadHidden(ctx: Context) {
        if (hiddenIds != null) return
        hiddenIds = prefs(ctx).getStringSet("hidden_ids", emptySet())!!.toMutableSet()
        hiddenChannels = prefs(ctx).getStringSet("hidden_channels", emptySet())!!.toMutableSet()
    }

    @Synchronized
    fun notInterested(ctx: Context, url: String, uploaderUrl: String?, uploader: String?) {
        loadHidden(ctx)
        YoutubeLink.parse(url)?.id?.let { hiddenIds!!.add(it) }
        if (!uploaderUrl.isNullOrEmpty() && !isSubscribed(ctx, uploaderUrl, uploader)) hiddenChannels!!.add(channelKey(uploaderUrl))
        prefs(ctx).edit().putStringSet("hidden_ids", hiddenIds!!.toSet())
            .putStringSet("hidden_channels", hiddenChannels!!.toSet())
            .putLong("changed_at", System.currentTimeMillis()).apply()
    }

    const val LIKED = "Liked videos"

    /** 👎: hides just this video from suggestions (not the whole channel). Returns true if now disliked. */
    @Synchronized
    fun toggleDislike(ctx: Context, url: String): Boolean {
        loadHidden(ctx)
        val id = YoutubeLink.parse(url)?.id ?: return false
        val now = if (hiddenIds!!.remove(id)) false else { hiddenIds!!.add(id); true }
        prefs(ctx).edit().putStringSet("hidden_ids", hiddenIds!!.toSet())
            .putLong("changed_at", System.currentTimeMillis()).apply()
        return now
    }

    @Synchronized
    fun isDisliked(ctx: Context, url: String): Boolean {
        loadHidden(ctx)
        return YoutubeLink.parse(url)?.id in hiddenIds!!
    }

    fun isLiked(ctx: Context, url: String) = playlist(ctx, LIKED).any { it.url == url }

    @Synchronized
    fun isHidden(ctx: Context, v: Video): Boolean {
        loadHidden(ctx)
        if (YoutubeLink.parse(v.url)?.id in hiddenIds!!) return true
        val ch = v.uploaderUrl ?: return false
        return channelKey(ch) in hiddenChannels!!
    }

    // Parsed lists are kept in memory, so scrolling lists never re-reads and re-parses storage.
    private val cache = HashMap<String, List<JSONObject>>()
    private var subKeys: Set<String>? = null
    private var subNames: Set<String>? = null

    @Synchronized
    private fun read(ctx: Context, key: String): List<JSONObject> = cache.getOrPut(key) {
        val arr = JSONArray(prefs(ctx).getString(key, "[]"))
        List(arr.length()) { arr.getJSONObject(it) }
    }

    @Synchronized
    private fun write(ctx: Context, key: String, items: List<JSONObject>) {
        cache[key] = items.toList()
        if (key == "subs") { subKeys = null; subNames = null }
        prefs(ctx).edit().putString(key, JSONArray(items).toString())
            .apply { if (key in SYNCED) putLong("changed_at", System.currentTimeMillis()) }.apply()
    }
}
