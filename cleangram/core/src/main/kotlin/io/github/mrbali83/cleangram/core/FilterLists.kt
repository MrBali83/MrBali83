package io.github.mrbali83.cleangram.core

/** Built-in filter lists. Kept small and readable on purpose. */
object FilterLists {

    /** Third-party advertising and tracking hosts. */
    val adAndTrackerHosts = listOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "google-analytics.com",
        "googletagmanager.com",
        "adservice.google.com",
        "an.facebook.com",
        "pixel.facebook.com",
        "connect.facebook.net",
        "scorecardresearch.com",
        "adsrvr.org",
        "criteo.com",
        "taboola.com",
        "outbrain.com",
        "amazon-adsystem.com",
        "branch.io",
        "app.adjust.com",
        "appsflyer.com",
    )

    /** Hosts whose own telemetry endpoints may be dropped. */
    val firstPartyHosts = listOf("instagram.com", "facebook.com")

    /** Path fragments of usage-logging endpoints (not login, not security). */
    val telemetryPaths = listOf(
        "/logging/",
        "/ajax/bz",
        "/ajax/logging",
        "/logging_client_events",
        "/falco",
    )

    /** Text labels Instagram web uses to mark ads, in several languages. */
    val sponsoredLabels = listOf(
        "Sponsored", "Gesponsert", "Sponzorált", "Sponzorisano", "Спонзорисано",
        "Sponsorisé", "Patrocinado", "Sponsorizzato", "Sponsorowane", "Gesponsord",
        "Реклама", "Sponzorováno", "Sponsrad", "Sponsoreret", "Sponset",
    )

    /** Labels for the "Suggested for you" blocks. */
    val suggestedLabels = listOf(
        "Suggested for you", "Suggested posts", "Vorschläge für dich",
        "Javasolt számodra", "Predloženo za tebe",
    )

    /** URL query parameters that only exist to track clicks. */
    val trackingParams = setOf(
        "fbclid", "gclid", "igshid", "igsh", "mibextid", "si", "ref_src",
    )
    const val TRACKING_PARAM_PREFIX = "utm_"
}
