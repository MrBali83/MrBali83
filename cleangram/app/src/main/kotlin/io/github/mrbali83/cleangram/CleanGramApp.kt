package io.github.mrbali83.cleangram

import android.app.Application
import io.github.mrbali83.cleangram.core.NetworkLog
import io.github.mrbali83.cleangram.data.SettingsStore

class CleanGramApp : Application() {
    lateinit var settings: SettingsStore
        private set

    /** Shared, in-memory only. */
    val networkLog = NetworkLog()

    @Volatile private var webResetPending = false

    /** Asks the browser screen to clear its cache and history on next resume. */
    fun requestWebReset() { webResetPending = true }

    fun consumeWebReset(): Boolean = webResetPending.also { webResetPending = false }

    override fun onCreate() {
        super.onCreate()
        settings = SettingsStore(this)
        settings.applyTheme()
        DebugLog.d("App", "started, debug=${BuildConfig.DEBUG}")
    }
}
