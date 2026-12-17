package io.github.mrbali83.cleangram.core

import java.net.URI

/** Result of checking one network request. */
sealed interface Decision {
    data object Allow : Decision
    data class Block(val reason: String) : Decision
}

/**
 * Client-side request filter, the same idea as a browser ad blocker.
 * It only ever *drops* requests made by the page; it never alters
 * authentication, cookies or security checks.
 */
class RequestFilter(private val settings: CleanSettings) {

    fun evaluate(url: String): Decision {
        val uri = parse(url) ?: return Decision.Allow
        val host = uri.host?.lowercase() ?: return Decision.Allow
        val path = uri.rawPath.orEmpty().lowercase()

        if (settings.blockTrackers && FilterLists.adAndTrackerHosts.any { host.matchesDomain(it) }) {
            return Decision.Block("ad/tracker host")
        }
        if (settings.blockTelemetry &&
            FilterLists.firstPartyHosts.any { host.matchesDomain(it) } &&
            FilterLists.telemetryPaths.any { path.contains(it) }
        ) {
            return Decision.Block("telemetry")
        }
        return Decision.Allow
    }

    private fun parse(url: String): URI? = try {
        URI(url)
    } catch (_: Exception) {
        null
    }
}

/** True when this host is [domain] or a subdomain of it. */
internal fun String.matchesDomain(domain: String): Boolean =
    this == domain || endsWith(".$domain")
