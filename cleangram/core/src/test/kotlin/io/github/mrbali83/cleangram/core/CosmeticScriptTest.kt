package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CosmeticScriptTest {
    @Test fun includesSponsoredLabelsByDefault() {
        val js = CosmeticScript.build(CleanSettings())
        assertTrue(js.contains("\"Sponsored\""))
        assertFalse(js.contains("Suggested for you"))
        assertTrue(js.contains("var hideBanners = true"))
    }

    @Test fun includesSuggestedWhenEnabled() {
        val js = CosmeticScript.build(CleanSettings(hideSuggested = true))
        assertTrue(js.contains("\"Suggested for you\""))
    }

    @Test fun emptyWhenEverythingOff() {
        val js = CosmeticScript.build(CleanSettings(hideSponsored = false, hideAppBanners = false))
        assertEquals("", js)
    }

    @Test fun escapesStringsSafely() {
        assertEquals("\"a\\\"b\"", CosmeticScript.jsString("a\"b"))
        assertEquals("\"\\u003c/script>\"", CosmeticScript.jsString("</script>"))
        assertEquals("\"Sponzor\\u00e1lt\"", CosmeticScript.jsString("Sponzorált"))
        assertEquals("\"\\\\n\"", CosmeticScript.jsString("\\n"))
    }

    @Test fun scriptIsBalanced() {
        val js = CosmeticScript.build(CleanSettings(hideSuggested = true))
        assertEquals(js.count { it == '(' }, js.count { it == ')' })
        assertEquals(js.count { it == '{' }, js.count { it == '}' })
    }
}
