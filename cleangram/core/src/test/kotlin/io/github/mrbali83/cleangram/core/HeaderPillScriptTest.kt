package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HeaderPillScriptTest {
    @Test fun usesChannelAndTitles() {
        val js = HeaderPillScript.build()
        assertTrue(js.contains("CleanGram.postMessage"))
        assertTrue(js.contains("\"For you\""))
        assertTrue(js.contains("window.__cgCount"))
    }

    @Test fun scriptIsBalanced() {
        val js = HeaderPillScript.build()
        assertEquals(js.count { it == '(' }, js.count { it == ')' })
        assertEquals(js.count { it == '{' }, js.count { it == '}' })
    }

    @Test fun pageScriptsAlwaysIncludePill() {
        val js = PageScripts.build(CleanSettings(hideSponsored = false, hideAppBanners = false))
        assertTrue(js.contains("cg-pill"))
        assertTrue(PageScripts.build(CleanSettings()).contains("\"Sponsored\""))
    }
}
