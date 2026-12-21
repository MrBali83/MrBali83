package com.mbplayer.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfo
import kotlin.concurrent.thread

/**
 * Problem report: the last 40 playback/loading problems, kept on the phone and shown in
 * Settings → Problem report, so it's clear why something didn't play.
 */
object ErrorLog {
    private const val MAX = 40
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("errorlog", Context.MODE_PRIVATE)

    /** Plain-language reason for an error. */
    fun reason(e: Throwable?): String {
        if (YtLimit.isBotBlock(e)) return "YouTube is limiting this connection (bot check)"
        val m = generateSequence(e) { it.cause }.mapNotNull { it.message }.joinToString(" | ")
        return when {
            m.contains("UNPLAYABLE") -> "YouTube refuses this video to other apps"
            m.contains("age", true) && m.contains("restrict", true) -> "Age-restricted video"
            m.contains("private", true) -> "Private video"
            m.contains("Unable to resolve host") || m.contains("UnknownHost") -> "No internet (name lookup failed)"
            m.contains("timeout", true) || m.contains("timed out", true) -> "Connection timed out"
            m.contains("403") -> "YouTube refused the stream (403)"
            m.contains("429") || m.contains("reCaptcha", true) -> "Too many requests (429)"
            else -> e?.javaClass?.simpleName ?: "Unknown problem"
        }
    }

    fun add(ctx: Context, where: String, e: Throwable?, video: String? = null) =
        add(ctx, where, reason(e), detail = generateSequence(e) { it.cause }.mapNotNull { it.message }.firstOrNull(), video = video)

    @Synchronized
    fun add(ctx: Context, where: String, what: String, detail: String? = null, video: String? = null) {
        val p = prefs(ctx.applicationContext)
        val arr = runCatching { JSONArray(p.getString("log", "[]")) }.getOrDefault(JSONArray())
        val entry = JSONObject().put("t", System.currentTimeMillis()).put("where", where).put("what", what)
        detail?.let { entry.put("detail", it.take(300)) }
        video?.let { entry.put("video", it) }
        val out = JSONArray().put(entry)
        for (i in 0 until minOf(arr.length(), MAX - 1)) out.put(arr.get(i))
        p.edit().putString("log", out.toString()).apply()
    }

    fun text(ctx: Context): String {
        val arr = runCatching { JSONArray(prefs(ctx).getString("log", "[]")) }.getOrDefault(JSONArray())
        if (arr.length() == 0) return "No problems recorded."
        val fmt = java.text.SimpleDateFormat("d MMM HH:mm:ss", java.util.Locale.getDefault())
        return (0 until arr.length()).joinToString("\n\n") { i ->
            val o = arr.getJSONObject(i)
            buildString {
                append(fmt.format(java.util.Date(o.optLong("t"))), " · ", o.optString("where"), "\n", o.optString("what"))
                o.optString("video").takeIf { it.isNotEmpty() }?.let { append("\n", it) }
                o.optString("detail").takeIf { it.isNotEmpty() }?.let { append("\n", it) }
            }
        }
    }

    fun clear(ctx: Context) = prefs(ctx).edit().remove("log").apply()

    /** Settings → Problem report: the list, plus a live connection test. */
    fun show(activity: Activity, back: () -> Unit) {
        val version = runCatching { activity.packageManager.getPackageInfo(activity.packageName, 0).versionName }.getOrNull()
        val limited = if (YtLimit.blocked()) "\n\n⚠ Right now: YouTube is limiting this connection. Wait a few minutes or switch Wi-Fi/mobile data." else ""
        Sheet.message(activity, "Problem report (v$version)", text(activity) + limited, listOf(
            "▶ Run connection test" to { runTest(activity) },
            "↗ Share report" to {
                activity.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, "MBplayer $version problem report\n\n" + text(activity)), "Share report"))
            },
            "🗑 Clear report" to { clear(activity); back() },
            "‹ Back" to back,
        ))
    }

    /** Checks the internet, YouTube, and loading one known video, step by step. */
    fun runTest(activity: Activity) {
        android.widget.Toast.makeText(activity, "Testing… (up to 30 s)", android.widget.Toast.LENGTH_SHORT).show()
        thread {
            val lines = mutableListOf<String>()
            fun step(name: String, block: () -> String) {
                val start = System.currentTimeMillis()
                val r = runCatching(block)
                val ms = System.currentTimeMillis() - start
                lines += if (r.isSuccess) "✅ $name (${ms} ms) ${r.getOrNull()}" else "❌ $name (${ms} ms): ${reason(r.exceptionOrNull())}\n   ${r.exceptionOrNull()?.message?.take(160) ?: ""}"
            }
            fun get(url: String) = OkDownloader.client.newCall(okhttp3.Request.Builder().url(url)
                .header("User-Agent", USER_AGENT).build()).execute().use { "HTTP ${it.code}" }
            step("Internet") { get("https://www.google.com/generate_204") }
            step("YouTube website") { get("https://www.youtube.com/") }
            step("Video info (YouTube)") {
                val info = StreamInfo.getInfo(ServiceList.YouTube, "https://www.youtube.com/watch?v=jNQXAC9IVRw")
                "${info.videoOnlyStreams.size + info.videoStreams.size} video streams"
            }
            val summary = when {
                lines[0].startsWith("❌") -> "\n\nResult: no internet on this connection."
                lines[2].startsWith("❌") -> "\n\nResult: internet works, but YouTube won't give video info right now. Usually a temporary limit: wait a few minutes or switch Wi-Fi/mobile data. If it lasts a day, YouTube changed something and MBplayer needs an update."
                else -> "\n\nResult: everything works. If one video still fails, it's that video."
            }
            if (lines[2].startsWith("❌")) add(activity, "Connection test", lines[2].substringAfter(": ").substringBefore("\n"))
            activity.runOnUiThread {
                if (!activity.isFinishing) Sheet.message(activity, "Connection test", lines.joinToString("\n") + summary)
            }
        }
    }
}
