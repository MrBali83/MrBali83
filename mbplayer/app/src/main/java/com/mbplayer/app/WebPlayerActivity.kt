package com.mbplayer.app

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity

/**
 * Fallback for videos the normal player can't get (some kids / licensed videos):
 * plays them in YouTube's own embedded web player.
 */
class WebPlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_ID = "video_id"
    }

    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(EXTRA_ID)?.takeIf { it.matches(Regex("[A-Za-z0-9_-]{11}")) }
            ?: return finish()
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(0xFF000000.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webChromeClient = WebChromeClient()
        }
        setContentView(web)
        val html = """
            <html><body style="margin:0;background:#000">
            <iframe style="position:fixed;inset:0;width:100%;height:100%;border:0"
              src="https://www.youtube-nocookie.com/embed/$id?autoplay=1&playsinline=1&rel=0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
            </body></html>
        """.trimIndent()
        // A real https origin is needed, or YouTube refuses to load the embed.
        web.loadDataWithBaseURL("https://mbplayer.app/", html, "text/html", "utf-8", null)
    }

    override fun onPause() {
        super.onPause()
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
