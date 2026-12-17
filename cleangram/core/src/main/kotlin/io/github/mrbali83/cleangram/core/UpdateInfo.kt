package io.github.mrbali83.cleangram.core

/**
 * Update check against the owner's own APK store (mrbali83.eu/store).
 * Runs only when the user taps "Check for updates"; nothing is sent
 * except a read of CleanGram's public store listing.
 */
object UpdateInfo {
    const val STORE_PAGE = "https://mrbali83.eu/store/"
    private const val SUPABASE = "https://cncvzoekquuegkclkbtg.supabase.co"

    /** Public, read-only key the store web page itself uses. */
    const val PUBLIC_KEY = "sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4"

    const val LISTING_URL =
        "$SUPABASE/rest/v1/apps?name=eq.CleanGram&select=version,file_path&order=created_at.desc&limit=1"

    fun downloadUrl(filePath: String): String = "$SUPABASE/storage/v1/object/public/apks/$filePath"

    /** True when [remote] is a higher version than [current], e.g. "0.4.0-debug" > "0.3.0-debug". */
    fun isNewer(remote: String, current: String): Boolean {
        val r = numbers(remote)
        val c = numbers(current)
        for (i in 0 until maxOf(r.size, c.size)) {
            val a = r.getOrElse(i) { 0 }
            val b = c.getOrElse(i) { 0 }
            if (a != b) return a > b
        }
        return false
    }

    private fun numbers(version: String): List<Int> =
        version.trim().removePrefix("v").substringBefore('-').split('.').map { it.toIntOrNull() ?: 0 }
}
