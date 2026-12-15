package com.mbplayer.desktop

import java.io.File
import kotlin.concurrent.thread

/**
 * Plays videos in mpv (bundled with the app). mpv asks yt-dlp for the streams, and yt-dlp uses
 * deno to solve YouTube's player challenges. No ads: only the video's own streams are played.
 */
object Player {
    /** Folder with mpv/, yt-dlp.exe and deno.exe (set by the packaged app). */
    private val tools: File? = System.getProperty("compose.application.resources.dir")?.let(::File)?.takeIf { it.isDirectory }

    private val mpv: String = tools?.let { File(it, "mpv/mpv.exe") }?.takeIf { it.exists() }?.path ?: "mpv"
    private val ytdlp: String = tools?.let { File(it, "yt-dlp.exe") }?.takeIf { it.exists() }?.path ?: "yt-dlp"

    private var current: Process? = null

    /** YouTube changes often, so keep yt-dlp current (works because the app installs per user). */
    fun updateYtDlpInBackground() {
        if (tools == null) return
        thread(isDaemon = true) {
            runCatching { ProcessBuilder(ytdlp, "-U").redirectErrorStream(true).start().apply { inputStream.readBytes() }.waitFor() }
        }
    }

    /** Starts the video in an mpv window (closing the previous one). Returns an error message or null. */
    fun play(v: Video): String? {
        val maxH = Library.maxHeight
        val args = mutableListOf(
            mpv,
            "--force-window=immediate",
            "--title=${v.title} - MBplayer",
            "--ytdl-format=bestvideo[height<=$maxH]+bestaudio/best[height<=$maxH]/best",
            "--script-opts=ytdl_hook-ytdl_path=$ytdlp",
            "--cache=yes",
            "--demuxer-max-bytes=300MiB",
        )
        if (Library.sponsorBlock) videoId(v.url)?.let { id ->
            val segs = YT.sponsorSegments(id)
            if (segs.isNotEmpty()) args += "--scripts-append=${sponsorScript(segs).path}"
        }
        args += v.url
        return runCatching {
            current?.destroy()
            val pb = ProcessBuilder(args).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD)
            // yt-dlp finds deno on PATH.
            tools?.let { pb.environment()["PATH"] = it.path + File.pathSeparator + (System.getenv("PATH") ?: "") }
            current = pb.start()
            Library.addToHistory(v)
            null
        }.getOrElse { "Couldn't start the player: ${it.message}" }
    }

    /** A tiny mpv Lua script that jumps over the given segments. */
    private fun sponsorScript(segs: List<Pair<Double, Double>>): File {
        val list = segs.joinToString(",") { "{${it.first},${it.second}}" }
        val lua = """
            local segs = {$list}
            mp.observe_property("time-pos", "number", function(_, t)
                if not t then return end
                for _, s in ipairs(segs) do
                    if t >= s[1] and t < s[2] - 0.3 then
                        mp.set_property_number("time-pos", s[2])
                        mp.osd_message("Skipped sponsor")
                        return
                    end
                end
            end)
        """.trimIndent()
        return File.createTempFile("mbplayer-sb", ".lua").apply { writeText(lua); deleteOnExit() }
    }
}
