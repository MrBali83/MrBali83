package io.github.mrbali83.cleangram

import android.util.Log

/** Logcat output in the debug (test) build only. Release builds log nothing. */
object DebugLog {
    private const val TAG = "CleanGram"

    fun d(area: String, message: String) {
        if (BuildConfig.DEBUG) Log.d(TAG, "[$area] $message")
    }
}
