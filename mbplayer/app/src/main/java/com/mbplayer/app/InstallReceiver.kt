package com.mbplayer.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.widget.Toast

/** Result of an update install: asks the user to confirm, or reports why it failed. */
class InstallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                // Android decided to ask: note who it has as installer, so the report shows why.
                context.getSharedPreferences("update", Context.MODE_PRIVATE).edit().putBoolean("asked", true).apply()
                ErrorLog.add(context, "Update", "Android asked to confirm the install", Updater.installerInfo(context))
                val confirm = if (Build.VERSION.SDK_INT >= 33)
                    intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                confirm?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let {
                    runCatching { context.startActivity(it) }.onFailure {
                        toast(context, "Open MBplayer again and tap Update to finish installing")
                    }
                }
            }
            PackageInstaller.STATUS_SUCCESS -> toast(context, "MBplayer updated")
            PackageInstaller.STATUS_FAILURE_ABORTED -> toast(context, "Update cancelled")
            else -> {
                val msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "error $status"
                ErrorLog.add(context, "Update", "Install failed (status $status)", msg)
                toast(context, "Update failed: $msg. Install it from My Files → Downloads → MBplayer")
            }
        }
    }

    private fun toast(context: Context, text: String) =
        Toast.makeText(context.applicationContext, text, Toast.LENGTH_LONG).show()
}
