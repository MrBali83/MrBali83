package com.mbplayer.app

import android.content.Context

/** On/off settings from Settings → categories. All stored in the "settings" file. */
object Prefs {
    const val SHOW_DATE = "show_date"          // upload date & time on cards and under the video
    const val SHOW_VIEWS = "show_views"        // view count under the video
    const val SHOW_LENGTH = "show_length"      // video length on cards
    const val CARD_BUTTONS = "card_buttons"    // ⊘ ↗ Subscribe on video cards
    const val LIKE = "btn_like"
    const val DISLIKE = "btn_dislike"
    const val SHARE = "btn_share"
    const val TV = "btn_tv"
    const val NOPE = "btn_nope"                // ⊘ Don't show content like this
    const val SKIP_SPONSOR = PlayerActivity.KEY_SPONSORBLOCK
    const val SKIP_SELFPROMO = "skip_selfpromo"     // "marketing": self-promotion, merch, own products
    const val SKIP_INTERACTION = "skip_interaction" // "marketing": like / subscribe reminders
    const val SKIP_INTRO = "skip_intro"
    const val SKIP_OUTRO = "skip_outro"
    const val REELS_AUTO = "reels_auto"        // vertical short videos open as Reels
    const val LOG_ERRORS = "log_errors"        // keep the problem report (on the phone only)
    const val USAGE_STATS = "usage_stats"      // count videos, start times, stalls (on the phone only)

    private val defaults = mapOf(
        SHOW_DATE to true, SHOW_VIEWS to true, SHOW_LENGTH to true, CARD_BUTTONS to true,
        LIKE to true, DISLIKE to true, SHARE to true, TV to true, NOPE to true,
        SKIP_SPONSOR to true, SKIP_SELFPROMO to true, SKIP_INTERACTION to true,
        SKIP_INTRO to false, SKIP_OUTRO to false, REELS_AUTO to true,
    )

    private fun file(ctx: Context) = ctx.getSharedPreferences("settings", Context.MODE_PRIVATE)
    fun on(ctx: Context, key: String) = file(ctx).getBoolean(key, defaults[key] ?: true)
    fun set(ctx: Context, key: String, value: Boolean) {
        file(ctx).edit().putBoolean(key, value).apply()
        listeners.forEach { it() }
    }

    /** Screens refresh themselves right away when a switch changes. */
    val listeners = mutableSetOf<() -> Unit>()

    /** SponsorBlock categories to skip, from the switches. */
    fun skipCategories(ctx: Context): List<String> = listOfNotNull(
        "sponsor".takeIf { on(ctx, SKIP_SPONSOR) },
        "selfpromo".takeIf { on(ctx, SKIP_SELFPROMO) },
        "interaction".takeIf { on(ctx, SKIP_INTERACTION) },
        "intro".takeIf { on(ctx, SKIP_INTRO) },
        "outro".takeIf { on(ctx, SKIP_OUTRO) },
    )

    /** "3 days ago · 17 Dec 2026, 14:05" */
    private val exactFormat by lazy { java.text.SimpleDateFormat("d MMM yyyy, HH:mm", java.util.Locale.getDefault()) }

    fun dateText(ms: Long): String? {
        if (ms <= 0) return null
        val ago = android.text.format.DateUtils.getRelativeTimeSpanString(ms, System.currentTimeMillis(),
            android.text.format.DateUtils.MINUTE_IN_MILLIS).toString()
        val exact = exactFormat.format(java.util.Date(ms))
        // Older than a week Android already writes the date itself ("30 Sept 2026"):
        // show the date once, with the time, instead of the same date twice.
        if (System.currentTimeMillis() - ms >= android.text.format.DateUtils.WEEK_IN_MILLIS) return exact
        return "$ago · $exact"
    }

    fun shortCount(n: Long): String = when {
        n < 0 -> ""
        n >= 1_000_000_000 -> String.format(java.util.Locale.US, "%.1fB", n / 1e9)
        n >= 1_000_000 -> String.format(java.util.Locale.US, "%.1fM", n / 1e6)
        n >= 10_000 -> "${n / 1000}K"
        n >= 1_000 -> String.format(java.util.Locale.US, "%.1fK", n / 1e3)
        else -> n.toString()
    }.replace(".0", "")
}
