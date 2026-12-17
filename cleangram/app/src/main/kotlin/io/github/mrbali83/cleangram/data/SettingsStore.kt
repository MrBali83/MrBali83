package io.github.mrbali83.cleangram.data

import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.edit
import io.github.mrbali83.cleangram.core.Accent
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.InterfaceScript
import io.github.mrbali83.cleangram.core.ThemeMode

/** Local preferences (SharedPreferences, excluded from backups). */
class SettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("settings", Context.MODE_PRIVATE)

    init {
        // v2: first-party logging block is now opt-in (it could break the profile grid).
        if (prefs.getInt(K_SCHEMA, 1) < 2) {
            prefs.edit { putBoolean(K_TELEMETRY, false); putInt(K_SCHEMA, 2) }
        }
    }

    fun load(): CleanSettings {
        val d = CleanSettings()
        return CleanSettings(
            hideSponsored = prefs.getBoolean(K_SPONSORED, d.hideSponsored),
            hideSuggested = prefs.getBoolean(K_SUGGESTED, d.hideSuggested),
            hideAppBanners = prefs.getBoolean(K_BANNERS, d.hideAppBanners),
            blockTrackers = prefs.getBoolean(K_TRACKERS, d.blockTrackers),
            blockTelemetry = prefs.getBoolean(K_TELEMETRY, d.blockTelemetry),
            stripTrackingParams = prefs.getBoolean(K_PARAMS, d.stripTrackingParams),
            ghostMode = prefs.getBoolean(K_GHOST, d.ghostMode),
            downloadFolder = prefs.getString(K_FOLDER, null) ?: d.downloadFolder,
            accent = runCatching { Accent.valueOf(prefs.getString(K_ACCENT, null) ?: "") }.getOrDefault(d.accent),
            textZoom = InterfaceScript.clampTextZoom(prefs.getInt(K_TEXT_ZOOM, d.textZoom)),
            compactLayout = prefs.getBoolean(K_COMPACT, d.compactLayout),
            pinchZoom = prefs.getBoolean(K_PINCH, d.pinchZoom),
            hideReelsTab = prefs.getBoolean(K_HIDE_REELS, d.hideReelsTab),
            hideExploreTab = prefs.getBoolean(K_HIDE_EXPLORE, d.hideExploreTab),
            playbackSpeed = InterfaceScript.clampSpeed(prefs.getFloat(K_SPEED, d.playbackSpeed)),
            theme = runCatching { ThemeMode.valueOf(prefs.getString(K_THEME, null) ?: "") }
                .getOrDefault(d.theme),
        )
    }

    fun save(s: CleanSettings) = prefs.edit {
        putBoolean(K_SPONSORED, s.hideSponsored)
        putBoolean(K_SUGGESTED, s.hideSuggested)
        putBoolean(K_BANNERS, s.hideAppBanners)
        putBoolean(K_TRACKERS, s.blockTrackers)
        putBoolean(K_TELEMETRY, s.blockTelemetry)
        putBoolean(K_PARAMS, s.stripTrackingParams)
        putBoolean(K_GHOST, s.ghostMode)
        putString(K_FOLDER, s.downloadFolder)
        putString(K_ACCENT, s.accent.name)
        putInt(K_TEXT_ZOOM, s.textZoom)
        putBoolean(K_COMPACT, s.compactLayout)
        putBoolean(K_PINCH, s.pinchZoom)
        putBoolean(K_HIDE_REELS, s.hideReelsTab)
        putBoolean(K_HIDE_EXPLORE, s.hideExploreTab)
        putFloat(K_SPEED, s.playbackSpeed)
        putString(K_THEME, s.theme.name)
    }

    fun applyTheme() {
        AppCompatDelegate.setDefaultNightMode(
            when (load().theme) {
                ThemeMode.SYSTEM -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
                ThemeMode.LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
                ThemeMode.DARK -> AppCompatDelegate.MODE_NIGHT_YES
            },
        )
    }

    private companion object {
        const val K_SPONSORED = "hide_sponsored"
        const val K_SUGGESTED = "hide_suggested"
        const val K_BANNERS = "hide_app_banners"
        const val K_TRACKERS = "block_trackers"
        const val K_TELEMETRY = "block_telemetry"
        const val K_PARAMS = "strip_params"
        const val K_GHOST = "ghost_mode"
        const val K_FOLDER = "download_folder"
        const val K_ACCENT = "accent"
        const val K_TEXT_ZOOM = "text_zoom"
        const val K_COMPACT = "compact_layout"
        const val K_PINCH = "pinch_zoom"
        const val K_HIDE_REELS = "hide_reels_tab"
        const val K_HIDE_EXPLORE = "hide_explore_tab"
        const val K_SPEED = "playback_speed"
        const val K_SCHEMA = "schema"
        const val K_THEME = "theme"
    }
}
