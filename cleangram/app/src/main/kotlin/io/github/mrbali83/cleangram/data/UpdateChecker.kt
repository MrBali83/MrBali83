package io.github.mrbali83.cleangram.data

import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.core.UpdateInfo
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

/** Latest CleanGram listing in the owner's store. */
data class StoreRelease(val version: String, val downloadUrl: String)

/** Reads CleanGram's public store listing. Call off the main thread. */
object UpdateChecker {
    fun fetchLatest(): StoreRelease? = try {
        val conn = URL(UpdateInfo.LISTING_URL).openConnection() as HttpURLConnection
        conn.connectTimeout = 10_000
        conn.readTimeout = 10_000
        conn.setRequestProperty("apikey", UpdateInfo.PUBLIC_KEY)
        conn.setRequestProperty("Accept", "application/json")
        try {
            if (conn.responseCode != 200) {
                null
            } else {
                val rows = JSONArray(conn.inputStream.bufferedReader().use { it.readText() })
                if (rows.length() == 0) {
                    null
                } else {
                    val row = rows.getJSONObject(0)
                    val path = row.optString("file_path")
                    if (path.isEmpty()) null else StoreRelease(row.optString("version"), UpdateInfo.downloadUrl(path))
                }
            }
        } finally {
            conn.disconnect()
        }
    } catch (e: Exception) {
        DebugLog.d("Update", "check failed: ${e.message}")
        null
    }
}
