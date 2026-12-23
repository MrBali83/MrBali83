package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Test

class UrlPolicyTest {
    private val policy = UrlPolicy(CleanSettings())

    @Test fun instagramStaysInApp() {
        assertEquals(Destination.IN_APP, policy.destination("https://www.instagram.com/p/abc/"))
        assertEquals(Destination.IN_APP, policy.destination("https://instagram.com/"))
    }

    @Test fun otherSitesOpenExternally() {
        assertEquals(Destination.EXTERNAL, policy.destination("https://example.com/"))
        assertEquals(Destination.EXTERNAL, policy.destination("http://www.instagram.com/"))
        assertEquals(Destination.EXTERNAL, policy.destination("https://evilinstagram.com/"))
        assertEquals(Destination.EXTERNAL, policy.destination("intent://foo#Intent;end"))
        assertEquals(Destination.EXTERNAL, policy.destination("https://l.instagram.com/?u=https%3A%2F%2Fexample.com"))
    }

    @Test fun unwrapsClickTrackingRedirect() {
        val wrapped = "https://l.instagram.com/?u=https%3A%2F%2Fexample.com%2Fpage%3Fa%3D1&e=AT0xyz"
        assertEquals("https://example.com/page?a=1", policy.unwrapRedirect(wrapped))
    }

    @Test fun refusesNonHttpRedirectTargets() {
        val wrapped = "https://l.instagram.com/?u=javascript%3Aalert(1)"
        assertEquals(wrapped, policy.unwrapRedirect(wrapped))
    }

    @Test fun stripsTrackingParams() {
        assertEquals(
            "https://example.com/page?a=1&b=2",
            policy.stripTrackingParams("https://example.com/page?utm_source=ig&a=1&fbclid=XYZ&b=2&igshid=1"),
        )
        assertEquals("https://example.com/page", policy.stripTrackingParams("https://example.com/page?utm_medium=x"))
        assertEquals("https://example.com/p#top", policy.stripTrackingParams("https://example.com/p?gclid=1#top"))
        assertEquals("https://example.com/", policy.stripTrackingParams("https://example.com/"))
    }

    @Test fun cleanOutboundCombinesBoth() {
        val wrapped = "https://l.instagram.com/?u=https%3A%2F%2Fshop.example%2F%3Futm_source%3Dig%26id%3D7"
        assertEquals("https://shop.example/?id=7", policy.cleanOutbound(wrapped))
    }

    @Test fun keepsParamsWhenStrippingDisabled() {
        val keep = UrlPolicy(CleanSettings(stripTrackingParams = false))
        assertEquals("https://example.com/?utm_source=x", keep.cleanOutbound("https://example.com/?utm_source=x"))
    }
}
