package com.mbplayer.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** MBplayer was just updated: start it again so the update ends where it began. */
class UpdatedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        val p = context.getSharedPreferences("update", Context.MODE_PRIVATE)
        val now = runCatching { context.packageManager.getPackageInfo(context.packageName, 0).versionName }.getOrNull()
        ErrorLog.add(context, "Update", "Updated ${p.getString("from", "?")} → $now · Android asked: " +
            if (p.getBoolean("asked", false)) "yes" else "no", Updater.installerInfo(context))
        if (context.getSharedPreferences("update", Context.MODE_PRIVATE).getBoolean("restart", false).not()) return
        context.getSharedPreferences("update", Context.MODE_PRIVATE).edit().putBoolean("restart", false).apply()
        runCatching {
            context.startActivity(
                Intent(context, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            )
        }
    }
}
