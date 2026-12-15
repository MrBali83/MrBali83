package com.mbplayer.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import org.json.JSONArray
import java.io.File
import java.io.IOException
import kotlin.concurrent.thread

/** Checks the MBS APK store for a newer MBplayer and installs it. */
object Updater {
    private const val STORE = "https://cncvzoekquuegkclkbtg.supabase.co"
    // Public, read-only key (safe to ship in the app).
    private const val KEY = "sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4"
    private const val APP_NAME = "Youtube MB Player"

    private data class Release(val version: String, val file: String)

    private fun latest(): Release? {
        val request = okhttp3.Request.Builder()
            .url("$STORE/rest/v1/apps?select=version,file_path&name=eq.${Uri.encode(APP_NAME)}")
            .header("apikey", KEY)
            .build()
        val body = OkDownloader.client.newCall(request).execute().use {
            if (!it.isSuccessful) throw IOException("HTTP ${it.code}")
            it.body!!.string()
        }
        val row = JSONArray(body).optJSONObject(0) ?: return null
        return Release(row.getString("version"), row.getString("file_path"))
    }

    /** "3.10" > "3.9" */
    private fun isNewer(remote: String, local: String): Boolean {
        val r = remote.split(".").map { it.toIntOrNull() ?: 0 }
        val l = local.split(".").map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(r.size, l.size)) {
            val a = r.getOrElse(i) { 0 }
            val b = l.getOrElse(i) { 0 }
            if (a != b) return a > b
        }
        return false
    }

    private fun currentVersion(activity: Activity) =
        activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: "0"

    /** [silent]: on app start, only speak up when there is an update. */
    fun check(activity: Activity, silent: Boolean) {
        if (!silent) Toast.makeText(activity, "Checking for updates…", Toast.LENGTH_SHORT).show()
        thread {
            val result = runCatching { latest() }
            activity.runOnUiThread {
                if (activity.isDestroyed) return@runOnUiThread
                val current = currentVersion(activity)
                val release = result.getOrNull()
                when {
                    release != null && isNewer(release.version, current) ->
                        AlertDialog.Builder(activity)
                            .setTitle("Update available")
                            .setMessage("MBplayer ${release.version} is ready (you have $current).")
                            .setPositiveButton("Update") { _, _ -> download(activity, release) }
                            .setNegativeButton("Later", null)
                            .show()
                    silent -> Unit
                    result.isFailure -> toast(activity, "Couldn't check: ${result.exceptionOrNull()?.message}")
                    else -> toast(activity, "You have the latest version ($current)")
                }
            }
        }
    }

    private fun download(activity: Activity, release: Release) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            toast(activity, "Allow MBplayer to install updates, then tap Update again")
            activity.startActivity(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}"))
            )
            return
        }
        toast(activity, "Downloading update…")
        thread {
            val result = runCatching {
                val dir = File(activity.cacheDir, "updates").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
                val apk = File(dir, "MBplayer-${release.version}.apk")
                val request = okhttp3.Request.Builder()
                    .url("$STORE/storage/v1/object/public/apks/${Uri.encode(release.file)}")
                    .build()
                OkDownloader.client.newCall(request).execute().use { resp ->
                    if (!resp.isSuccessful) throw IOException("HTTP ${resp.code}")
                    apk.outputStream().use { out -> resp.body!!.byteStream().copyTo(out) }
                }
                apk
            }
            activity.runOnUiThread {
                result.onSuccess { apk ->
                    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", apk)
                    activity.startActivity(
                        Intent(Intent.ACTION_VIEW)
                            .setDataAndType(uri, "application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                }.onFailure { toast(activity, "Update failed: ${it.message}") }
            }
        }
    }

    private fun toast(activity: Activity, text: String) =
        Toast.makeText(activity.applicationContext, text, Toast.LENGTH_LONG).show()
}
