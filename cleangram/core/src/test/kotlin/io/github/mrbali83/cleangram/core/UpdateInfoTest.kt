package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateInfoTest {
    @Test fun comparesVersions() {
        assertTrue(UpdateInfo.isNewer("0.4.0-debug", "0.3.0-debug"))
        assertTrue(UpdateInfo.isNewer("0.10.0", "0.9.9"))
        assertTrue(UpdateInfo.isNewer("1.0", "0.9.0-debug"))
        assertFalse(UpdateInfo.isNewer("0.3.0-debug", "0.3.0-debug"))
        assertFalse(UpdateInfo.isNewer("0.2.0", "0.3.0"))
        assertFalse(UpdateInfo.isNewer("0.3", "0.3.0"))
        assertFalse(UpdateInfo.isNewer("garbage", "0.1.0"))
    }

    @Test fun buildsDownloadUrl() {
        assertEquals(
            "https://cncvzoekquuegkclkbtg.supabase.co/storage/v1/object/public/apks/1-a.apk",
            UpdateInfo.downloadUrl("1-a.apk"),
        )
    }
}
