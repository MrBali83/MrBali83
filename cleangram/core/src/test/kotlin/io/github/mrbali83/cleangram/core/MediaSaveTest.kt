package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MediaSaveTest {
    @Test fun acceptsOnlyInstagramMediaCdn() {
        assertTrue(MediaSave.isAllowedUrl("https://scontent-vie1-1.cdninstagram.com/v/t51/abc.jpg?stp=x"))
        assertTrue(MediaSave.isAllowedUrl("https://instagram.fvie1-1.fna.fbcdn.net/o1/v/t16/f2/m86/clip.mp4?efg=1"))
        assertFalse(MediaSave.isAllowedUrl("http://scontent.cdninstagram.com/a.jpg"))
        assertFalse(MediaSave.isAllowedUrl("https://evil-cdninstagram.com/a.jpg"))
        assertFalse(MediaSave.isAllowedUrl("blob:https://www.instagram.com/123"))
        assertFalse(MediaSave.isAllowedUrl("https://example.com/a.mp4"))
    }

    @Test fun namesFilesByType() {
        assertEquals("CleanGram_1.mp4", MediaSave.fileName("https://x.fbcdn.net/v/clip.mp4?a=1", "1"))
        assertEquals("CleanGram_1.webp", MediaSave.fileName("https://x.cdninstagram.com/p.webp", "1"))
        assertEquals("CleanGram_1.jpg", MediaSave.fileName("https://x.cdninstagram.com/p.jpg?x", "1"))
        assertEquals("CleanGram_1.jpg", MediaSave.fileName("https://x.cdninstagram.com/noext", "1"))
    }

    @Test fun includedInPageScripts() {
        assertTrue(PageScripts.build(CleanSettings()).contains("__cgDownload"))
    }
}

class MediaSaveFolderTest {
    @Test fun sanitizesFolderNames() {
        assertEquals("CleanGram", MediaSave.sanitizeFolder(""))
        assertEquals("CleanGram", MediaSave.sanitizeFolder("../.."))
        assertEquals("MySaves", MediaSave.sanitizeFolder(" My/Saves "))
        assertEquals("My Saves", MediaSave.sanitizeFolder("My Saves"))
        assertEquals("Mentések_2026", MediaSave.sanitizeFolder("Mentések_2026"))
        assertEquals(40, MediaSave.sanitizeFolder("a".repeat(80)).length)
    }
}

class MediaSaveTracksTest {
    @Test fun stripsByteRange() {
        assertEquals(
            "https://x.fbcdn.net/o1/v/t16/clip.mp4?efg=abc&_nc_ht=x",
            MediaSave.fullTrackUrl("https://x.fbcdn.net/o1/v/t16/clip.mp4?efg=abc&bytestart=0&byteend=1234&_nc_ht=x"),
        )
        assertEquals("https://x.fbcdn.net/a.mp4", MediaSave.fullTrackUrl("https://x.fbcdn.net/a.mp4?bytestart=1&byteend=2"))
        assertEquals("https://x.fbcdn.net/a.mp4", MediaSave.fullTrackUrl("https://x.fbcdn.net/a.mp4"))
    }

    @Test fun picksDistinctAllowedTracks() {
        val got = MediaSave.trackCandidates(
            listOf(
                "https://x.fbcdn.net/v.mp4?bytestart=100&byteend=200",
                "https://x.fbcdn.net/v.mp4?bytestart=0&byteend=99",
                "https://x.fbcdn.net/a.mp4?bytestart=0&byteend=50",
                "https://evil.com/v.mp4",
                "https://x.fbcdn.net/thumb.jpg",
            ),
        )
        assertEquals(listOf("https://x.fbcdn.net/v.mp4", "https://x.fbcdn.net/a.mp4"), got)
    }
}
