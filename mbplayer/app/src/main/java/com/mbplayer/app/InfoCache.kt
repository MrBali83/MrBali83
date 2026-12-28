package com.mbplayer.app

import android.os.SystemClock
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfo
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * App-wide store of YouTube video lookups (the ~2 s "YouTube info" part of a start).
 * A lookup starts the moment a video is tapped, before the player screen opens, and the
 * player picks up that same lookup instead of starting a second one. Results are kept for
 * an hour, so re-opening a recent video skips the wait.
 */
object InfoCache {
    private const val KEEP_MS = 60 * 60_000L
    private const val MAX = 60

    private class Entry(val info: StreamInfo, val at: Long)
    private val done = ConcurrentHashMap<String, Entry>()
    private val running = ConcurrentHashMap<String, Future<Result<StreamInfo>>>()
    private val pool = Executors.newFixedThreadPool(2)

    private fun key(url: String) = YoutubeLink.parse(url)?.id ?: url

    fun cached(url: String): StreamInfo? =
        done[key(url)]?.takeIf { SystemClock.elapsedRealtime() - it.at < KEEP_MS }?.info

    fun put(url: String, info: StreamInfo) {
        val now = SystemClock.elapsedRealtime()
        done[key(url)] = Entry(info, now)
        if (done.size > MAX) {
            done.entries.filter { now - it.value.at >= KEEP_MS }.forEach { done.remove(it.key) }
            while (done.size > MAX) done.entries.minByOrNull { it.value.at }?.let { done.remove(it.key) } ?: break
        }
    }

    /** Start looking a video up in the background (no-op if it is known or already running). */
    fun prefetch(url: String) {
        val k = key(url)
        if (cached(url) != null || running.containsKey(k)) return
        running[k] = pool.submit<Result<StreamInfo>> {
            runCatching { StreamInfo.getInfo(ServiceList.YouTube, url) }
                .onSuccess { put(url, it) }
                .also { running.remove(k) }
        }
    }

    /**
     * The video's info: from the cache, from a lookup already running (started at the tap),
     * or looked up now. [fresh] skips the cache, for retries that need new stream links.
     * Call off the main thread. Throws the extractor's error, so callers handle it as before.
     */
    fun get(url: String, fresh: Boolean = false): StreamInfo {
        if (!fresh) {
            cached(url)?.let { return it }
            running[key(url)]?.let { f ->
                runCatching { f.get(30, TimeUnit.SECONDS) }.getOrNull()?.let { return it.getOrThrow() }
            }
        }
        return StreamInfo.getInfo(ServiceList.YouTube, url).also { put(url, it) }
    }
}
