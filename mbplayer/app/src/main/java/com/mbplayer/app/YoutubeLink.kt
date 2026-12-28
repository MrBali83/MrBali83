package com.mbplayer.app

/**
 * Turns any YouTube link (WhatsApp shares with ?si=, &list=, youtu.be, shorts, music...)
 * into a plain watch URL, so the extractor always accepts it.
 */
data class YoutubeLink(val id: String, val startMs: Long) {
    val url get() = "https://www.youtube.com/watch?v=$id"

    companion object {
        private const val ID = "([A-Za-z0-9_-]{11})"
        private val patterns = listOf(
            Regex("[?&]v=$ID"),
            Regex("youtu\\.be/$ID"),
            Regex("/(?:shorts|live|embed|v|e)/$ID"),
        )
        private val time = Regex("[?&#](?:t|start)=([0-9hms]+)")
        private val firstUrl = Regex("https?://\\S+")

        fun parse(text: String): YoutubeLink? {
            val link = firstUrl.find(text)?.value ?: text
            if (!link.contains("youtu")) return null
            val id = patterns.firstNotNullOfOrNull { it.find(link)?.groupValues?.get(1) } ?: return null
            return YoutubeLink(id, parseTime(time.find(link)?.groupValues?.get(1)))
        }

        /** "90", "90s", "1m30s", "1h2m3s" -> milliseconds. */
        private fun parseTime(t: String?): Long {
            if (t.isNullOrEmpty()) return 0L
            t.toLongOrNull()?.let { return it * 1000 }
            var seconds = 0L
            Regex("(\\d+)([hms])").findAll(t).forEach {
                val n = it.groupValues[1].toLong()
                seconds += when (it.groupValues[2]) { "h" -> n * 3600; "m" -> n * 60; else -> n }
            }
            return seconds * 1000
        }
    }
}
