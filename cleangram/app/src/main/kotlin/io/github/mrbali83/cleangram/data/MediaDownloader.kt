package io.github.mrbali83.cleangram.data

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Environment
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.core.MediaSave
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Saves on-screen media to Downloads/<folder> with Android's download
 * manager, which shows progress in the notification shade and retries on
 * flaky networks.
 */
object MediaDownloader {
    fun save(context: Context, url: String, folder: String, history: DownloadHistory): Boolean {
        if (!MediaSave.isAllowedUrl(url)) return false
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        val name = MediaSave.fileName(url, stamp)
        val dir = MediaSave.sanitizeFolder(folder)
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle(name)
            .setDescription(dir)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "$dir/$name")
        val dm = context.getSystemService(DownloadManager::class.java) ?: return false
        val id = dm.enqueue(request)
        history.add(SavedItem(id, "$dir/$name", System.currentTimeMillis()))
        DebugLog.d("Save", "queued $dir/$name as $id")
        return true
    }

    /** content:// URI of a saved item, or null if it's missing or still downloading. */
    fun uriFor(context: Context, item: SavedItem): Uri? =
        item.uri?.let { Uri.parse(it) }
            ?: context.getSystemService(DownloadManager::class.java)?.getUriForDownloadedFile(item.downloadId)

    fun mimeFor(context: Context, item: SavedItem): String =
        if (item.uri != null) {
            context.contentResolver.getType(Uri.parse(item.uri)) ?: "video/mp4"
        } else {
            context.getSystemService(DownloadManager::class.java)?.getMimeTypeForDownloadedFile(item.downloadId) ?: "*/*"
        }

    /** Total bytes of finished downloads in [ids] (download-manager items only). */
    fun totalSize(context: Context, ids: List<Long>): Long {
        val dmIds = ids.filter { it > 0 }
        if (dmIds.isEmpty()) return 0
        val dm = context.getSystemService(DownloadManager::class.java) ?: return 0
        var total = 0L
        dm.query(DownloadManager.Query().setFilterById(*dmIds.toLongArray()))?.use { c ->
            val col = c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)
            while (c.moveToNext()) if (col >= 0) total += c.getLong(col).coerceAtLeast(0)
        }
        return total
    }

    /** Deletes the file and its history entry. */
    fun delete(context: Context, item: SavedItem, history: DownloadHistory) {
        if (item.uri != null) {
            runCatching { context.contentResolver.delete(Uri.parse(item.uri), null, null) }
        } else {
            context.getSystemService(DownloadManager::class.java)?.remove(item.downloadId)
        }
        history.remove(item.downloadId)
    }
}
