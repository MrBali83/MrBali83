package io.github.mrbali83.cleangram.ui

import android.webkit.CookieManager
import android.webkit.WebStorage
import android.widget.CompoundButton
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.ThemeMode
import io.github.mrbali83.cleangram.databinding.SheetSettingsBinding

/** Settings as a full-height bottom sheet: swipe down to close. */
class SettingsSheet(
    private val activity: AppCompatActivity,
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
        dialog.setOnDismissListener { onClosed() }
        dialog.show()
    }

    private fun bindViews() {
        val s = store.load()
        bind(binding.hideSponsored, s.hideSponsored) { c, v -> c.copy(hideSponsored = v) }
        bind(binding.hideSuggested, s.hideSuggested) { c, v -> c.copy(hideSuggested = v) }
        bind(binding.hideAppBanners, s.hideAppBanners) { c, v -> c.copy(hideAppBanners = v) }
        bind(binding.blockTrackers, s.blockTrackers) { c, v -> c.copy(blockTrackers = v) }
        bind(binding.blockTelemetry, s.blockTelemetry) { c, v -> c.copy(blockTelemetry = v) }
        bind(binding.stripParams, s.stripTrackingParams) { c, v -> c.copy(stripTrackingParams = v) }
        bind(binding.ghostMode, s.ghostMode) { c, v -> c.copy(ghostMode = v) }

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

    private fun bind(view: CompoundButton, value: Boolean, change: (CleanSettings, Boolean) -> CleanSettings) {
        view.isChecked = value
        view.setOnCheckedChangeListener { _, checked -> store.save(change(store.load(), checked)) }
    }
}
