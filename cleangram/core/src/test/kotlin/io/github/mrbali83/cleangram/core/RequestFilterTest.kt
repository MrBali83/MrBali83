package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RequestFilterTest {
    private val filter = RequestFilter(CleanSettings(blockTelemetry = true))

    @Test fun blocksAdHosts() {
        assertTrue(filter.evaluate("https://securepubads.g.doubleclick.net/tag/js/gpt.js") is Decision.Block)
        assertTrue(filter.evaluate("https://www.google-analytics.com/collect?v=1") is Decision.Block)
        assertTrue(filter.evaluate("https://connect.facebook.net/en_US/fbevents.js") is Decision.Block)
    }

    @Test fun blocksFirstPartyTelemetry() {
        assertEquals(Decision.Block("telemetry"), filter.evaluate("https://www.instagram.com/logging/falco"))
        assertEquals(Decision.Block("telemetry"), filter.evaluate("https://www.instagram.com/ajax/bz?__a=1"))
        assertEquals(Decision.Block("telemetry"), filter.evaluate("https://graph.instagram.com/logging_client_events"))
    }

    @Test fun allowsNormalInstagramTraffic() {
        assertEquals(Decision.Allow, filter.evaluate("https://www.instagram.com/"))
        assertEquals(Decision.Allow, filter.evaluate("https://www.instagram.com/accounts/login/"))
        assertEquals(Decision.Allow, filter.evaluate("https://www.instagram.com/api/graphql"))
        assertEquals(Decision.Allow, filter.evaluate("https://scontent.cdninstagram.com/v/t51/photo.jpg"))
    }

    @Test fun doesNotMatchLookalikeDomains() {
        assertEquals(Decision.Allow, filter.evaluate("https://notdoubleclick.net/x"))
        assertEquals(Decision.Allow, filter.evaluate("https://example.com/logging/x"))
    }

    @Test fun respectsDisabledSettings() {
        val off = RequestFilter(CleanSettings(blockTrackers = false, blockTelemetry = false))
        assertEquals(Decision.Allow, off.evaluate("https://doubleclick.net/ad"))
        assertEquals(Decision.Allow, off.evaluate("https://www.instagram.com/logging/falco"))
    }

    @Test fun ignoresMalformedUrls() {
        assertEquals(Decision.Allow, filter.evaluate("not a url ::"))
        assertEquals(Decision.Allow, filter.evaluate("data:image/png;base64,AAAA"))
    }
}
