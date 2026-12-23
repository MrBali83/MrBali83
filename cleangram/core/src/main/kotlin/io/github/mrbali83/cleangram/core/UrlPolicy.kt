package io.github.mrbali83.cleangram.core

import java.net.URI
import java.net.URLDecoder

/** Where a link the user taps should open. */
enum class Destination { IN_APP, EXTERNAL }

/** Decides which links stay inside the app and cleans tracking from the rest. */
class UrlPolicy(private val settings: CleanSettings) {

    private val inAppDomains = listOf("instagram.com", "cdninstagram.com")

    fun destination(url: String): Destination {
        val host = hostOf(url) ?: return Destination.EXTERNAL
        val scheme = schemeOf(url)
        if (scheme != "https") return Destination.EXTERNAL
        if (host == "l.instagram.com") return Destination.EXTERNAL
        return if (inAppDomains.any { host.matchesDomain(it) }) Destination.IN_APP else Destination.EXTERNAL
    }

    /**
     * Prepares an outbound link: unwraps Instagram's l.instagram.com
     * click-tracking redirect and removes tracking parameters.
     */
    fun cleanOutbound(url: String): String {
        val unwrapped = unwrapRedirect(url)
        return if (settings.stripTrackingParams) stripTrackingParams(unwrapped) else unwrapped
    }

    fun unwrapRedirect(url: String): String {
        val uri = runCatching { URI(url) }.getOrNull() ?: return url
        if (uri.host?.lowercase() != "l.instagram.com") return url
        val target = queryParams(uri.rawQuery)["u"] ?: return url
        val decoded = URLDecoder.decode(target, Charsets.UTF_8)
        return if (decoded.startsWith("http://") || decoded.startsWith("https://")) decoded else url
    }

    fun stripTrackingParams(url: String): String {
        val uri = runCatching { URI(url) }.getOrNull() ?: return url
        val rawQuery = uri.rawQuery ?: return url
        val kept = rawQuery.split("&").filter { part ->
            val key = URLDecoder.decode(part.substringBefore("="), Charsets.UTF_8).lowercase()
            key.isNotEmpty() &&
                key !in FilterLists.trackingParams &&
                !key.startsWith(FilterLists.TRACKING_PARAM_PREFIX)
        }
        val base = url.substringBefore("?")
        val fragment = uri.rawFragment?.let { "#$it" }.orEmpty()
        return if (kept.isEmpty()) base + fragment else base + "?" + kept.joinToString("&") + fragment
    }

    private fun queryParams(rawQuery: String?): Map<String, String> =
        rawQuery.orEmpty().split("&").filter { it.contains("=") }.associate {
            URLDecoder.decode(it.substringBefore("="), Charsets.UTF_8) to it.substringAfter("=")
        }

    private fun hostOf(url: String) = runCatching { URI(url).host?.lowercase() }.getOrNull()
    private fun schemeOf(url: String) = runCatching { URI(url).scheme?.lowercase() }.getOrNull()

}
