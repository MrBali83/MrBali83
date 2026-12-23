package com.mbplayer.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** MBplayer was just updated: start it again so the update ends where it began. */
class UpdatedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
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
