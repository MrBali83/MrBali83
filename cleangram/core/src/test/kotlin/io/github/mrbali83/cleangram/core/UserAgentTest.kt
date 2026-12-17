package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Test

class UserAgentTest {
    @Test
    fun removesWebViewMarkers() {
        val wv = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36"
        assertEquals(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.135 Mobile Safari/537.36",
            UserAgent.clean(wv),
        )
    }

    @Test
    fun leavesChromeUnchanged() {
        val chrome = "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        assertEquals(chrome, UserAgent.clean(chrome))
    }
}
