package com.mbplayer.app

import android.app.Activity
import android.content.Context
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
            m.contains("country", true) -> "Blocked in your country by the video's owner"
            m.contains("claimed content", true) || m.contains("copyright", true) -> "Blocked by a copyright claim (no player can show it)"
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
        if (!Prefs.on(ctx, Prefs.LOG_ERRORS)) return
        val p = prefs(ctx.applicationContext)
        val arr = runCatching { JSONArray(p.getString("log", "[]")) }.getOrDefault(JSONArray())
        val entry = JSONObject().put("t", System.currentTimeMillis()).put("where", where).put("what", what)
        detail?.let { entry.put("detail", it.take(300)) }
        video?.let { entry.put("video", it) }
        val out = JSONArray().put(entry)
        for (i in 0 until minOf(arr.length(), MAX - 1)) out.put(arr.get(i))
        p.edit().putString("log", out.toString()).apply()
    }

    /** The app crashed: save it right now (the process is about to end). */
    @Synchronized
    fun crash(ctx: Context, e: Throwable) {
        if (!Prefs.on(ctx, Prefs.LOG_ERRORS)) return
        val p = prefs(ctx.applicationContext)
        val arr = runCatching { JSONArray(p.getString("log", "[]")) }.getOrDefault(JSONArray())
        val where = e.stackTrace.firstOrNull { it.className.startsWith("com.mbplayer") }?.let { "${it.fileName}:${it.lineNumber}" } ?: "?"
        val entry = JSONObject().put("t", System.currentTimeMillis()).put("where", "CRASH")
            .put("what", "${e.javaClass.simpleName} at $where").put("detail", (e.message ?: "").take(300))
        val out = JSONArray().put(entry)
        for (i in 0 until minOf(arr.length(), MAX - 1)) out.put(arr.get(i))
        p.edit().putString("log", out.toString()).putLong("s_crashes", p.getLong("s_crashes", 0) + 1).commit()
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

    // ---- Usage stats (only counted on the phone; never sent anywhere) ----

    fun count(ctx: Context, key: String, by: Long = 1) {
        if (!Prefs.on(ctx, Prefs.USAGE_STATS)) return
        val p = prefs(ctx.applicationContext)
        val e = p.edit().putLong("s_$key", p.getLong("s_$key", 0) + by)
        if (!p.contains("s_since")) e.putLong("s_since", System.currentTimeMillis())
        e.apply()
    }

    private fun stat(ctx: Context, key: String) = prefs(ctx).getLong("s_$key", 0)

    fun statsText(ctx: Context): String {
        val opened = stat(ctx, "opened"); val started = stat(ctx, "started")
        val avg = if (started > 0) stat(ctx, "start_ms") / started else 0
        val infoN = stat(ctx, "info_n")
        val infoAvg = if (infoN > 0) stat(ctx, "info_ms") / infoN else 0
        val since = prefs(ctx).getLong("s_since", 0L).takeIf { it > 0 }
            ?.let { java.text.SimpleDateFormat("d MMM yyyy", java.util.Locale.getDefault()).format(java.util.Date(it)) } ?: "now"
        return """
            Since $since
            Videos opened: $opened
            Videos started: $started
            Average start time: ${"%.1f".format(avg / 1000.0)} s
              of which YouTube info: ${"%.1f".format(infoAvg / 1000.0)} s, loading video: ${"%.1f".format(maxOf(0L, avg - infoAvg) / 1000.0)} s
            Waits for loading (incl. after jumps): ${stat(ctx, "stalls")}
            Open failures: ${stat(ctx, "open_failed")}
            Blocked in your country: ${stat(ctx, "country_blocked")}
            Blocked by copyright claims: ${stat(ctx, "claim_blocked")}
            Slow starts (over 8 s): ${stat(ctx, "stuck")}
            Playback errors: ${stat(ctx, "play_errors")}
            Auto-recovered: ${stat(ctx, "recovered")}
            Bot-check limits: ${stat(ctx, "bot")}
            Reels watched: ${stat(ctx, "reels")}
            Reels skipped (not available to other apps): ${stat(ctx, "reels_skipped")}
            App crashes: ${stat(ctx, "crashes")}
        """.trimIndent() + if (YtLimit.blocked()) "\n\n⚠ Right now: YouTube is limiting this connection." else ""
    }

    fun resetStats(ctx: Context) {
        val e = prefs(ctx).edit()
        prefs(ctx).all.keys.filter { it.startsWith("s_") }.forEach { e.remove(it) }
        e.putLong("s_since", System.currentTimeMillis()).apply()
    }

    /** Ready-to-paste report: device, version, stats and the last problems. */
    fun fullReport(ctx: Context): String {
        val version = runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull()
        val net = runCatching {
            val cm = ctx.getSystemService(android.net.ConnectivityManager::class.java)
            val caps = cm.getNetworkCapabilities(cm.activeNetwork)
            when {
                caps == null -> "offline"
                caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
                caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR) -> "mobile data"
                else -> "other"
            } + ", ~${(caps?.linkDownstreamBandwidthKbps ?: 0) / 1000} Mbit/s"
        }.getOrDefault("unknown")
        return "MBplayer $version report\n" +
            "${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}, Android ${android.os.Build.VERSION.RELEASE}\n" +
            "Network: $net\n\n--- Stats ---\n${statsText(ctx)}\n\n--- Last problems ---\n${text(ctx)}"
    }

    fun copyReport(ctx: Context) {
        val cm = ctx.getSystemService(android.content.ClipboardManager::class.java)
        cm.setPrimaryClip(android.content.ClipData.newPlainText("MBplayer report", fullReport(ctx)))
        android.widget.Toast.makeText(ctx, "Report copied: paste it in the chat", android.widget.Toast.LENGTH_SHORT).show()
    }

    /** Settings → categories → 🩺 Error monitoring & stats. */
    fun showMenu(activity: Activity, back: () -> Unit) {
        val self = { showMenu(activity, back) }
        Sheet.menu(activity, "Error monitoring & stats", back = back, rows = listOf(
            Sheet.Row.Action("📋  Copy full report (paste it to me)") { copyReport(activity) },
            Sheet.Row.Action("▶  Run connection test") { runTest(activity) },
            Sheet.Row.Action("📊  Usage stats") { Sheet.message(activity, "Usage stats", statsText(activity), listOf("‹ Back" to self)) },
            Sheet.Row.Action("🩺  Problem list") {
                Sheet.message(activity, "Problem list", text(activity), listOf(
                    "📋 Copy full report" to { copyReport(activity) }, "‹ Back" to self))
            },
            Sheet.Row.Toggle("Record problems", Prefs.LOG_ERRORS, "Keeps the last 40 problems on this phone"),
            Sheet.Row.Toggle("Count usage stats", Prefs.USAGE_STATS, "Videos, start times, stalls. Stays on this phone"),
            Sheet.Row.Action("🗑  Clear problems and stats") {
                clear(activity); resetStats(activity)
                android.widget.Toast.makeText(activity, "Cleared", android.widget.Toast.LENGTH_SHORT).show()
            },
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
            val result = lines.joinToString("\n") + summary
            activity.runOnUiThread {
                if (!activity.isFinishing) Sheet.message(activity, "Connection test", result, listOf(
                    "📋 Copy test + report" to {
                        val cm = activity.getSystemService(android.content.ClipboardManager::class.java)
                        cm.setPrimaryClip(android.content.ClipData.newPlainText("MBplayer report", "Connection test\n$result\n\n" + fullReport(activity)))
                        android.widget.Toast.makeText(activity, "Copied: paste it in the chat", android.widget.Toast.LENGTH_SHORT).show()
                    }))
            }
        }
    }
}
