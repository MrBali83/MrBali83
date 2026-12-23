package io.github.mrbali83.cleangram.core

import org.junit.Assert.assertEquals
import org.junit.Test

class NetworkLogTest {
    private fun entry(i: Int, blocked: Boolean = false) =
        NetworkEntry(i.toLong(), "host$i", "/", blocked, if (blocked) "test" else null)

    @Test fun keepsNewestFirstWithinCapacity() {
        val log = NetworkLog(capacity = 3)
        (1..5).forEach { log.record(entry(it)) }
        assertEquals(listOf("host5", "host4", "host3"), log.snapshot().map { it.host })
        assertEquals(5L, log.allowedCount)
    }

    @Test fun countsBlockedAndClears() {
        val log = NetworkLog()
        log.record(entry(1, blocked = true))
        log.record(entry(2))
        assertEquals(1L, log.blockedCount)
        assertEquals(1L, log.allowedCount)
        log.clear()
        assertEquals(0, log.snapshot().size)
        assertEquals(0L, log.blockedCount)
    }
}
