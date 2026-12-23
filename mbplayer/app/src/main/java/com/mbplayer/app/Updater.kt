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
                    // You asked (Check for updates): update right away, no extra question.
                    release != null && isNewer(release.version, current) && !silent -> download(activity, release)
                    release != null && isNewer(release.version, current) ->
                        Sheet.message(activity, "Update available",
                            "MBplayer ${release.version} is ready (you have $current).",
                            listOf("Update" to { download(activity, release) }, "Later" to {}))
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
        // Only a percentage while it downloads, then it installs and restarts by itself.
        val progress = AlertDialog.Builder(activity)
            .setTitle("Updating MBplayer ${release.version}")
            .setMessage("Downloading… 0%")
            .setCancelable(false)
            .show()
        fun show(text: String) = activity.runOnUiThread { if (!activity.isFinishing) progress.setMessage(text) }
        thread {
            val result = runCatching {
                val dir = File(activity.cacheDir, "updates").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
                val apk = File(dir, "MBplayer-${release.version}.apk")
                val request = okhttp3.Request.Builder()
                    .url("$STORE/storage/v1/object/public/apks/${Uri.encode(release.file)}")
                    .build()
                OkDownloader.client.newCall(request).execute().use { resp ->
                    if (!resp.isSuccessful) throw IOException("HTTP ${resp.code}")
                    val body = resp.body!!
                    val total = body.contentLength()
                    apk.outputStream().use { out ->
                        body.byteStream().use { input ->
                            val buf = ByteArray(64 * 1024)
                            var done = 0L
                            var shown = -1
                            while (true) {
                                val n = input.read(buf)
                                if (n < 0) break
                                out.write(buf, 0, n)
                                done += n
                                val pct = if (total > 0) (done * 100 / total).toInt() else -1
                                if (pct != shown && pct >= 0) { shown = pct; show("Downloading… $pct%") }
                            }
                        }
                    }
                }
                apk
            }
            val saved = result.getOrNull()?.let { apk ->
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) null
                else runCatching { Downloads.publish(activity, apk, apk.name, APK_MIME) }.getOrNull()
            }
            activity.runOnUiThread {
                if (activity.isFinishing) return@runOnUiThread
                result.onSuccess { apk ->
                    progress.setMessage("Installing… MBplayer restarts by itself")
                    install(activity, apk) {
                        // Session install couldn't start: go straight to Android's own install screen (no extra MBplayer dialog).
                        progress.dismiss()
                        fallbackInstall(activity, apk, if (saved != null) "copy in Downloads/MBplayer" else null)
                    }
                }.onFailure { progress.dismiss(); toast(activity, "Update failed: ${it.message}") }
            }
        }
    }

    /**
     * Installs through Android's PackageInstaller session (reports errors instead of hanging).
     * Playback is stopped first so the installer can replace the running app cleanly.
     */
    private fun install(activity: Activity, apk: File, onFail: () -> Unit) {
        runCatching {
            PlayerHolder.stop()
            activity.stopService(Intent(activity, PlaybackService::class.java))
        }
        thread {
            val result = runCatching {
                val installer = activity.packageManager.packageInstaller
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                params.setAppPackageName(activity.packageName)
                params.setSize(apk.length())
                // Android 12+: MBplayer updating itself may skip the "Update this app?" question.
                // (Android still asks once if MBplayer wasn't the app that installed itself last time.)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
                    params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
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
                    activity.getSharedPreferences("update", android.content.Context.MODE_PRIVATE)
                        .edit().putBoolean("restart", true).putBoolean("asked", false)
                        .putString("from", currentVersion(activity)).commit()
                    ErrorLog.add(activity, "Update", "Installing ${apk.name.removePrefix("MBplayer-").removeSuffix(".apk")} " +
                        "over ${currentVersion(activity)}", installerInfo(activity))
                    session.commit(callback.intentSender)
                }
            }
            result.onFailure {
                ErrorLog.add(activity, "Update", it)
                activity.runOnUiThread { onFail() }
            }
        }
    }

    /** Who Android has on record as MBplayer's installer, for the problem report. */
    fun installerInfo(ctx: android.content.Context): String {
        val pm = ctx.packageManager
        val who = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val i = pm.getInstallSourceInfo(ctx.packageName)
                var t = "installer=${i.installingPackageName}, started by=${i.initiatingPackageName}"
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) t += ", update owner=${i.updateOwnerPackageName}"
                t
            } else @Suppress("DEPRECATION") "installer=${pm.getInstallerPackageName(ctx.packageName)}"
        }.getOrElse { "installer=unknown (${it.javaClass.simpleName})" }
        val canInstall = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || pm.canRequestPackageInstalls()
        val silentPerm = ctx.checkSelfPermission("android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION") ==
            android.content.pm.PackageManager.PERMISSION_GRANTED
        return "$who, install permission=$canInstall, update-without-asking permission=$silentPerm, " +
            "Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT}), MBplayer targets ${ctx.applicationInfo.targetSdkVersion}"
    }

    /** Classic installer screen, used if the session install can't start. */
    private fun fallbackInstall(activity: Activity, apk: File, reason: String?) {
        ErrorLog.add(activity, "Update", "Silent install couldn't start: Android's install screen opened", installerInfo(activity))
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
