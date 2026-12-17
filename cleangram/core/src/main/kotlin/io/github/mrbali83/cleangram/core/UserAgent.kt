package io.github.mrbali83.cleangram.core

/**
 * Makes the WebView's user agent read like plain Chrome for Android.
 * Instagram treats the "; wv" WebView marker as an embedded browser:
 * it shows "Use the app" prompts and limits features such as sending
 * photos in chats. Only the marker is removed; the real device,
 * Android and Chrome versions stay as they are.
 */
object UserAgent {
    private val WV = Regex(";\\s*wv\\)")
    private val VERSION = Regex("Version/[0-9.]+\\s+")

    fun clean(ua: String): String = ua.replace(WV, ")").replace(VERSION, "")
}
