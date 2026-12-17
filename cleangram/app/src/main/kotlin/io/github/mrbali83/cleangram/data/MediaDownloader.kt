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

/** Saves on-screen media to Downloads/CleanGram with Android's download manager. */
object MediaDownloader {
    fun save(context: Context, url: String): Boolean {
        if (!MediaSave.isAllowedUrl(url)) return false
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        val name = MediaSave.fileName(url, stamp)
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle(name)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "CleanGram/$name")
        val dm = context.getSystemService(DownloadManager::class.java) ?: return false
        dm.enqueue(request)
        DebugLog.d("Save", "queued $name")
        return true
    }
}
