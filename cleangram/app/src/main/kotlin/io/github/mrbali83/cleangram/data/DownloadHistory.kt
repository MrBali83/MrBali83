package io.github.mrbali83.cleangram.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** One saved item. [downloadId] is Android DownloadManager's id. */
data class SavedItem(val downloadId: Long, val name: String, val timeMillis: Long, val uri: String? = null)

/** Local list of saved media (on this device only, newest first, max 300). */
class DownloadHistory(context: Context) {
    private val prefs = context.getSharedPreferences("downloads", Context.MODE_PRIVATE)

    @Synchronized
    fun all(): List<SavedItem> {
        val arr = runCatching { JSONArray(prefs.getString(KEY, "[]")) }.getOrDefault(JSONArray())
        return (0 until arr.length()).mapNotNull { i ->
            arr.optJSONObject(i)?.let { SavedItem(it.optLong("id"), it.optString("name"), it.optLong("time"), it.optString("uri").ifEmpty { null }) }
        }
    }

    @Synchronized
    fun add(item: SavedItem) = write(listOf(item) + all().take(MAX - 1))

    @Synchronized
    fun remove(downloadId: Long) = write(all().filterNot { it.downloadId == downloadId })

    @Synchronized
    fun clear() = write(emptyList())

    private fun write(items: List<SavedItem>) {
        val arr = JSONArray()
        items.forEach { arr.put(JSONObject().put("id", it.downloadId).put("name", it.name).put("time", it.timeMillis).put("uri", it.uri ?: "")) }
        prefs.edit().putString(KEY, arr.toString()).apply()
    }

    private companion object {
        const val KEY = "items"
        const val MAX = 300
    }
}
