package io.github.mrbali83.cleangram.ui

import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.widget.CompoundButton
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.ThemeMode
import io.github.mrbali83.cleangram.databinding.ActivitySettingsBinding

class SettingsActivity : AppCompatActivity() {

    private lateinit var binding: ActivitySettingsBinding
    private val store get() = (application as CleanGramApp).settings

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivitySettingsBinding.inflate(layoutInflater)
        setContentView(binding.root)
        binding.root.applySystemBarPadding()
        binding.toolbar.setNavigationOnClickListener { finish() }

        val s = store.load()
        bind(binding.hideSponsored, s.hideSponsored) { c, v -> c.copy(hideSponsored = v) }
        bind(binding.hideSuggested, s.hideSuggested) { c, v -> c.copy(hideSuggested = v) }
        bind(binding.hideAppBanners, s.hideAppBanners) { c, v -> c.copy(hideAppBanners = v) }
        bind(binding.blockTrackers, s.blockTrackers) { c, v -> c.copy(blockTrackers = v) }
        bind(binding.blockTelemetry, s.blockTelemetry) { c, v -> c.copy(blockTelemetry = v) }
        bind(binding.stripParams, s.stripTrackingParams) { c, v -> c.copy(stripTrackingParams = v) }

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
            store.applyTheme()
        }

        binding.clearData.setOnClickListener {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
            (application as CleanGramApp).requestWebReset()
            Toast.makeText(this, R.string.cleared, Toast.LENGTH_SHORT).show()
        }
    }

    private fun bind(view: CompoundButton, value: Boolean, change: (CleanSettings, Boolean) -> CleanSettings) {
        view.isChecked = value
        view.setOnCheckedChangeListener { _, checked -> store.save(change(store.load(), checked)) }
    }
}
