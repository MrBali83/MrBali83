package io.github.mrbali83.cleangram.ui

import android.app.Activity
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.Accent

/** Applies the chosen accent color. Call in onCreate before setContentView. */
fun Activity.applyAccent() {
    val accent = (application as CleanGramApp).settings.load().accent
    theme.applyStyle(accent.overlay(), true)
}

fun Accent.overlay(): Int = when (this) {
    Accent.TEAL -> R.style.ThemeOverlay_CleanGram_Accent_Teal
    Accent.PINK -> R.style.ThemeOverlay_CleanGram_Accent_Pink
    Accent.BLUE -> R.style.ThemeOverlay_CleanGram_Accent_Blue
    Accent.PURPLE -> R.style.ThemeOverlay_CleanGram_Accent_Purple
    Accent.ORANGE -> R.style.ThemeOverlay_CleanGram_Accent_Orange
}
