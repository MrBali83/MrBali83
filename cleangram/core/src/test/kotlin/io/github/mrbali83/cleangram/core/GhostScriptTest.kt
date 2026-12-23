package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GhostScriptTest {
    private val regex = Regex(GhostScript.SEEN_PATTERN, RegexOption.IGNORE_CASE)

    @Test fun matchesStorySeenSignals() {
        assertTrue(regex.containsMatchIn("fb_api_req_friendly_name=PolarisStoriesV3SeenMutation"))
        assertTrue(regex.containsMatchIn("https://www.instagram.com/api/v1/stories/reel/seen"))
        assertTrue(regex.containsMatchIn("https://i.instagram.com/api/v1/media/seen/"))
        assertTrue(regex.containsMatchIn("usePolarisStoriesReelSeenMutation"))
        assertTrue(regex.containsMatchIn("PolarisStorySeenMutation"))
    }

    @Test fun ignoresNormalTraffic() {
        assertFalse(regex.containsMatchIn("fb_api_req_friendly_name=PolarisFeedTimelineQuery"))
        assertFalse(regex.containsMatchIn("https://www.instagram.com/api/v1/feed/reels_tray/"))
        assertFalse(regex.containsMatchIn("https://www.instagram.com/stories/someone/123/"))
        assertFalse(regex.containsMatchIn("fb_api_req_friendly_name=PolarisPostLikeMutation"))
        assertFalse(regex.containsMatchIn("PolarisProfilePostsQuery PolarisProfileReelsTabContentQuery"))
    }

    @Test fun onlyInjectedWhenEnabled() {
        assertFalse(PageScripts.build(CleanSettings()).contains("__cgGhost"))
        assertTrue(PageScripts.build(CleanSettings(ghostMode = true)).contains("__cgGhost"))
    }

    @Test fun scriptIsBalanced() {
        val js = GhostScript.build()
        assertEquals(js.count { it == '(' }, js.count { it == ')' })
        assertEquals(js.count { it == '{' }, js.count { it == '}' })
    }
}
