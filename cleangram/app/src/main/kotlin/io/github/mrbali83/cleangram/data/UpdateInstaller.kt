package io.github.mrbali83.cleangram.data

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import io.github.mrbali83.cleangram.DebugLog
import java.io.File

/**
 * Downloads a CleanGram update from the owner's store and installs it with
 * Android's PackageInstaller. Android asks once to allow CleanGram to
 * install apps; on Android 12+ later updates can then install without a
 * prompt because CleanGram installed itself.
 */
object UpdateInstaller {

    /** Downloads [url] into the app cache. Call off the main thread. */
    fun download(context: Context, url: String, onProgress: (Int) -> Unit): File {
        val dir = File(context.cacheDir, "updates").apply { mkdirs() }
        val target = File(dir, "cleangram-update.apk")
        HttpFiles.download(url, target, onProgress)
        DebugLog.d("Update", "downloaded ${target.length()} bytes")
        return target
    }

    /** True when the downloaded file is a CleanGram APK for this exact app id. */
    fun isOurApk(context: Context, apk: File): Boolean =
        context.packageManager.getPackageArchiveInfo(apk.path, 0)?.packageName == context.packageName

    fun install(context: Context, apk: File) {
        val installer = context.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(context.packageName)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            }
        }
        val sessionId = installer.createSession(params)
        installer.openSession(sessionId).use { session ->
            session.openWrite("cleangram.apk", 0, apk.length()).use { out ->
                apk.inputStream().use { it.copyTo(out) }
                session.fsync(out)
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
            val pending = PendingIntent.getBroadcast(
                context,
                sessionId,
                Intent(context, InstallResultReceiver::class.java),
                flags,
            )
            session.commit(pending.intentSender)
        }
        DebugLog.d("Update", "install session $sessionId committed")
    }
}
