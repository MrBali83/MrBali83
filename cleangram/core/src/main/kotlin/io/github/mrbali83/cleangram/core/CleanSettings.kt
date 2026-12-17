package io.github.mrbali83.cleangram.core

/** All user preferences. Stored locally on the device only. */
data class CleanSettings(
    val hideSponsored: Boolean = true,
    val hideSuggested: Boolean = false,
    val hideAppBanners: Boolean = true,
    val blockTrackers: Boolean = true,
    val blockTelemetry: Boolean = true,
    val stripTrackingParams: Boolean = true,
    val ghostMode: Boolean = false,
    val downloadFolder: String = MediaSave.DEFAULT_FOLDER,
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val accent: Accent = Accent.TEAL,
    /** WebView text size in percent (80-140). */
    val textZoom: Int = 100,
    val compactLayout: Boolean = false,
    val pinchZoom: Boolean = true,
    val hideReelsTab: Boolean = false,
    val hideExploreTab: Boolean = false,
)

enum class ThemeMode { SYSTEM, LIGHT, DARK }

enum class Accent { TEAL, PINK, BLUE, PURPLE, ORANGE }
