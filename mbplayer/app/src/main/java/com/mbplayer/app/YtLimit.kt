package com.mbplayer.app

import org.schabi.newpipe.extractor.exceptions.SignInConfirmNotBotException

/**
 * YouTube sometimes answers "sign in to confirm you're not a bot" when one connection asks
 * for many videos quickly. When that happens, background lookups pause for a few minutes
 * so the block can clear instead of getting worse.
 */
object YtLimit {
    @Volatile private var blockedUntil = 0L

    fun blocked() = System.currentTimeMillis() < blockedUntil

    fun noteBlock() {
        blockedUntil = System.currentTimeMillis() + 3 * 60_000L
    }

    fun isBotBlock(e: Throwable?): Boolean {
        var t = e
        while (t != null) {
            if (t is SignInConfirmNotBotException) return true
            val m = t.message ?: ""
            if (m.contains("temporarily blocked") || m.contains("not a bot")) return true
            t = t.cause
        }
        return false
    }

    const val MESSAGE = "YouTube is limiting this connection for a few minutes. " +
        "Wait a bit, or switch between Wi-Fi and mobile data."
}
