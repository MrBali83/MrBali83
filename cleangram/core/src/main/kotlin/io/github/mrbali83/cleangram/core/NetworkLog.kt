package io.github.mrbali83.cleangram.core

/** One request seen by the app, kept in memory only. */
data class NetworkEntry(
    val timeMillis: Long,
    val host: String,
    val path: String,
    val blocked: Boolean,
    val reason: String?,
)

/**
 * In-memory ring buffer behind the in-app "Network activity" screen.
 * Nothing is written to disk or sent anywhere.
 */
class NetworkLog(private val capacity: Int = 500) {
    private val entries = ArrayDeque<NetworkEntry>()
    var allowedCount = 0L
        private set
    var blockedCount = 0L
        private set

    @Synchronized
    fun record(entry: NetworkEntry) {
        if (entry.blocked) blockedCount++ else allowedCount++
        if (entries.size >= capacity) entries.removeFirst()
        entries.addLast(entry)
    }

    @Synchronized
    fun snapshot(): List<NetworkEntry> = entries.toList().asReversed()

    @Synchronized
    fun clear() {
        entries.clear()
        allowedCount = 0
        blockedCount = 0
    }
}
