package io.github.mrbali83.cleangram.data

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.widget.Toast
import androidx.core.content.IntentCompat
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.R

/** Receives the result of an update install session. Not exported. */
class InstallResultReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        DebugLog.d("Update", "install status $status")
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                // Android shows its own "Update this app?" confirmation.
                IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent::class.java)
                    ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    ?.let { context.startActivity(it) }
            }
            PackageInstaller.STATUS_SUCCESS -> Unit // Android restarts the app process.
            else -> {
                val msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE).orEmpty()
                Toast.makeText(context, context.getString(R.string.update_install_failed, msg), Toast.LENGTH_LONG).show()
            }
        }
    }
}
