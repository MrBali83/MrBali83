package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class InterfaceScriptTest {
    @Test fun cssFollowsSettings() {
        assertEquals("", InterfaceScript.css(CleanSettings()))
        val css = InterfaceScript.css(CleanSettings(hideReelsTab = true, hideExploreTab = true, compactLayout = true))
        assertTrue(css.contains("""a[href="/reels/"]"""))
        assertTrue(css.contains("""a[href="/explore/"]"""))
        assertTrue(css.contains("zoom:0.9"))
    }

    @Test fun scriptEmptyWhenNothingEnabled() {
        assertEquals("", InterfaceScript.build(CleanSettings(pinchZoom = false)))
        assertTrue(InterfaceScript.build(CleanSettings()).contains("user-scalable=yes"))
    }

    @Test fun clampsTextZoom() {
        assertEquals(80, InterfaceScript.clampTextZoom(10))
        assertEquals(140, InterfaceScript.clampTextZoom(300))
        assertEquals(110, InterfaceScript.clampTextZoom(110))
    }

    @Test fun scriptIsBalanced() {
        val js = InterfaceScript.build(CleanSettings(hideReelsTab = true, compactLayout = true))
        assertEquals(js.count { it == '(' }, js.count { it == ')' })
        assertEquals(js.count { it == '{' }, js.count { it == '}' })
        assertFalse(js.isEmpty())
    }
}

class PlaybackSpeedTest {
    @Test fun clampsAndCycles() {
        assertEquals(1.25f, InterfaceScript.clampSpeed(1.3f))
        assertEquals(2f, InterfaceScript.clampSpeed(9f))
        assertEquals(1.25f, InterfaceScript.nextSpeed(1f))
        assertEquals(0.5f, InterfaceScript.nextSpeed(2f))
    }

    @Test fun speedScriptOnlyWhenNeeded() {
        assertEquals("", InterfaceScript.build(CleanSettings(pinchZoom = false)))
        assertTrue(InterfaceScript.build(CleanSettings(pinchZoom = false, playbackSpeed = 1.5f)).contains("__cgSpeed = 1.5"))
    }
}
