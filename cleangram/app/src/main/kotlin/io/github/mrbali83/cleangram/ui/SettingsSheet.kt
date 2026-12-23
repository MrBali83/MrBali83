package io.github.mrbali83.cleangram.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.os.Build
import android.text.format.Formatter
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.widget.CompoundButton
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewCompat
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import io.github.mrbali83.cleangram.BuildConfig
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.Accent
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.InterfaceScript
import io.github.mrbali83.cleangram.core.MediaSave
import io.github.mrbali83.cleangram.data.DownloadHistory
import io.github.mrbali83.cleangram.data.MediaDownloader
import io.github.mrbali83.cleangram.core.ThemeMode
import io.github.mrbali83.cleangram.databinding.SheetSettingsBinding
import java.io.File

/** Settings as a full-height bottom sheet: swipe down to close. */
class SettingsSheet(
    private val activity: AppCompatActivity,
    private val onClearCache: () -> Unit,
    private val onClosed: () -> Unit,
) {
    private val binding = SheetSettingsBinding.inflate(activity.layoutInflater)
    private val app = activity.application as CleanGramApp
    private val store get() = app.settings
    private val dialog = BottomSheetDialog(activity)

    fun show() {
        bindViews()
        dialog.setContentView(binding.root)
        dialog.behavior.apply {
            state = BottomSheetBehavior.STATE_EXPANDED
            skipCollapsed = true
        }
        dialog.setOnDismissListener {
            saveFolder()
            onClosed()
        }
        dialog.show()
    }

    private fun bindViews() {
        val s = store.load()
        binding.downloadFolder.setText(s.downloadFolder)
        binding.downloadFolder.setOnEditorActionListener { v, _, _ -> saveFolder(); v.clearFocus(); false }
        binding.openHistory.setOnClickListener {
            activity.startActivity(Intent(activity, DownloadsActivity::class.java))
        }
        binding.clearCache.setOnClickListener {
            onClearCache()
            Toast.makeText(activity, R.string.cache_cleared, Toast.LENGTH_SHORT).show()
            refreshStorage()
        }
        binding.copyDiagnostics.setOnClickListener { copyDiagnostics() }
        binding.aboutText.text = activity.getString(R.string.about_text, BuildConfig.VERSION_NAME)
        refreshStorage()
        bind(binding.hideSponsored, s.hideSponsored) { c, v -> c.copy(hideSponsored = v) }
        bind(binding.hideSuggested, s.hideSuggested) { c, v -> c.copy(hideSuggested = v) }
        bind(binding.hideAppBanners, s.hideAppBanners) { c, v -> c.copy(hideAppBanners = v) }
        bind(binding.blockTrackers, s.blockTrackers) { c, v -> c.copy(blockTrackers = v) }
        bind(binding.blockTelemetry, s.blockTelemetry) { c, v -> c.copy(blockTelemetry = v) }
        bind(binding.stripParams, s.stripTrackingParams) { c, v -> c.copy(stripTrackingParams = v) }
        bind(binding.ghostMode, s.ghostMode) { c, v -> c.copy(ghostMode = v) }
        bind(binding.hideReelsTab, s.hideReelsTab) { c, v -> c.copy(hideReelsTab = v) }
        bind(binding.hideExploreTab, s.hideExploreTab) { c, v -> c.copy(hideExploreTab = v) }
        bind(binding.compactLayout, s.compactLayout) { c, v -> c.copy(compactLayout = v) }
        bind(binding.pinchZoom, s.pinchZoom) { c, v -> c.copy(pinchZoom = v) }

        val accentIds = mapOf(
            Accent.TEAL to R.id.accentTeal,
            Accent.PINK to R.id.accentPink,
            Accent.BLUE to R.id.accentBlue,
            Accent.PURPLE to R.id.accentPurple,
            Accent.ORANGE to R.id.accentOrange,
        )
        binding.accentGroup.check(accentIds.getValue(s.accent))
        binding.accentGroup.setOnCheckedStateChangeListener { _, ids ->
            val accent = accentIds.entries.firstOrNull { it.value == ids.firstOrNull() }?.key ?: return@setOnCheckedStateChangeListener
            if (accent != store.load().accent) store.save(store.load().copy(accent = accent))
        }

        fun speedLabel() = activity.getString(R.string.playback_speed, formatSpeed(store.load().playbackSpeed))
        binding.speedButton.text = speedLabel()
        binding.speedButton.setOnClickListener {
            store.save(store.load().copy(playbackSpeed = InterfaceScript.nextSpeed(store.load().playbackSpeed)))
            binding.speedButton.text = speedLabel()
        }

        binding.textZoom.value = s.textZoom.toFloat()
        binding.textZoomLabel.text = activity.getString(R.string.text_size_value, s.textZoom)
        binding.textZoom.addOnChangeListener { _, value, fromUser ->
            binding.textZoomLabel.text = activity.getString(R.string.text_size_value, value.toInt())
            if (fromUser) store.save(store.load().copy(textZoom = InterfaceScript.clampTextZoom(value.toInt())))
        }

        binding.themeGroup.check(
            when (s.theme) {
                ThemeMode.SYSTEM -> R.id.themeSystem
                ThemeMode.LIGHT -> R.id.themeLight
                ThemeMode.DARK -> R.id.themeDark
            },
        )
        binding.themeGroup.addOnButtonCheckedListener { _, id, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val theme = when (id) {
                R.id.themeLight -> ThemeMode.LIGHT
                R.id.themeDark -> ThemeMode.DARK
                else -> ThemeMode.SYSTEM
            }
            if (theme == store.load().theme) return@addOnButtonCheckedListener
            store.save(store.load().copy(theme = theme))
            dialog.dismiss()
            store.applyTheme()
        }

        binding.clearData.setOnClickListener {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
            app.requestWebReset()
            Toast.makeText(activity, R.string.cleared, Toast.LENGTH_SHORT).show()
        }
    }

    private fun saveFolder() {
        val folder = MediaSave.sanitizeFolder(binding.downloadFolder.text?.toString().orEmpty())
        if (folder != store.load().downloadFolder) store.save(store.load().copy(downloadFolder = folder))
        if (binding.downloadFolder.text?.toString() != folder) binding.downloadFolder.setText(folder)
    }

    /** Cache and saved-media sizes, computed off the main thread. */
    private fun refreshStorage() {
        Thread {
            val cache = dirSize(activity.cacheDir)
            val saved = MediaDownloader.totalSize(activity, DownloadHistory(activity).all().map { it.downloadId })
            activity.runOnUiThread {
                binding.storageSummary.text = activity.getString(
                    R.string.storage_summary,
                    Formatter.formatShortFileSize(activity, cache),
                    Formatter.formatShortFileSize(activity, saved),
                )
            }
        }.start()
    }

    private fun dirSize(dir: File): Long = dir.walkTopDown().filter { it.isFile }.sumOf { it.length() }

    private fun copyDiagnostics() {
        val webView = WebViewCompat.getCurrentWebViewPackage(activity)
        val log = app.networkLog
        val text = buildString {
            appendLine("CleanGram ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")
            appendLine("Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT}), ${Build.MANUFACTURER} ${Build.MODEL}")
            appendLine("WebView ${webView?.packageName} ${webView?.versionName}")
            appendLine("Requests: ${log.allowedCount} allowed, ${log.blockedCount} blocked")
            appendLine("Settings: ${store.load()}")
        }
        activity.getSystemService(ClipboardManager::class.java)
            ?.setPrimaryClip(ClipData.newPlainText("CleanGram diagnostics", text))
        Toast.makeText(activity, R.string.diagnostics_copied, Toast.LENGTH_LONG).show()
    }

    private fun bind(view: CompoundButton, value: Boolean, change: (CleanSettings, Boolean) -> CleanSettings) {
        view.isChecked = value
        view.setOnCheckedChangeListener { _, checked -> store.save(change(store.load(), checked)) }
    }
}
