package com.mbplayer.app

import android.app.Activity
import android.app.PendingIntent
import android.content.pm.PackageInstaller
import android.content.Intent
import android.net.Uri
import android.os.Build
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

    /**
     * Downloads first (no permission needed), keeps a copy in Downloads/MBplayer, then hands the APK
     * to the system installer. The installer asks for "install unknown apps" itself and continues
     * afterwards; this avoids Samsung tablets bouncing out of the settings page we used to open.
     */
    private fun download(activity: Activity, release: Release) {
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
            val saved = result.getOrNull()?.let { apk ->
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) null
                else runCatching { Downloads.publish(activity, apk, apk.name, APK_MIME) }.getOrNull()
            }
            activity.runOnUiThread {
                if (activity.isFinishing) return@runOnUiThread
                result.onSuccess { apk -> showInstall(activity, apk, saved) }
                    .onFailure { toast(activity, "Update failed: ${it.message}") }
            }
        }
    }

    private fun showInstall(activity: Activity, apk: File, saved: String?) {
        val where = if (saved != null) "\n\nA copy is also in Downloads/MBplayer. If installing here doesn't work, " +
            "open it from My Files → Downloads → MBplayer." else ""
        val needsAllow = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()
        val allow = if (needsAllow) "\n\nIf Android asks, turn on \"Allow from this source\", then go back." else ""
        AlertDialog.Builder(activity)
            .setTitle("Update downloaded")
            .setMessage("Tap Install to update MBplayer.$allow$where")
            .setCancelable(false)
            .setPositiveButton("Install") { _, _ -> install(activity, apk) }
            .setNeutralButton("Open Downloads") { _, _ ->
                runCatching {
                    activity.startActivity(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }.onFailure { toast(activity, "Open My Files → Downloads → MBplayer") }
            }
            .setNegativeButton("Later", null)
            .show()
    }

    /**
     * Installs through Android's PackageInstaller session (reports errors instead of hanging).
     * Playback is stopped first so the installer can replace the running app cleanly.
     */
    private fun install(activity: Activity, apk: File) {
        runCatching {
            PlayerHolder.stop()
            activity.stopService(Intent(activity, PlaybackService::class.java))
        }
        toast(activity, "Installing update…")
        thread {
            val result = runCatching {
                val installer = activity.packageManager.packageInstaller
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                params.setAppPackageName(activity.packageName)
                params.setSize(apk.length())
                val id = installer.createSession(params)
                installer.openSession(id).use { session ->
                    session.openWrite("base.apk", 0, apk.length()).use { out ->
                        apk.inputStream().use { it.copyTo(out) }
                        session.fsync(out)
                    }
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                        (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
                    val callback = PendingIntent.getBroadcast(
                        activity, id, Intent(activity, InstallReceiver::class.java), flags
                    )
                    session.commit(callback.intentSender)
                }
            }
            result.onFailure { e ->
                activity.runOnUiThread { fallbackInstall(activity, apk, e.message) }
            }
        }
    }

    /** Classic installer screen, used if the session install can't start. */
    private fun fallbackInstall(activity: Activity, apk: File, reason: String?) {
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", apk)
        runCatching {
            activity.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, APK_MIME)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }.onFailure { toast(activity, "Install failed ($reason). Open My Files → Downloads → MBplayer") }
    }

    private const val APK_MIME = "application/vnd.android.package-archive"

    private fun toast(activity: Activity, text: String) =
        Toast.makeText(activity.applicationContext, text, Toast.LENGTH_LONG).show()
}
