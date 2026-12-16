package com.mbplayer.app

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * For videos YouTube only lets its own player show (e.g. "made for kids"): YouTube's embedded
 * player, laid out like MBplayer's own screen: search + tabs on top, video docked below,
 * full screen when the phone is turned.
 */
class WebPlayerActivity : AppCompatActivity() {
    companion object {
        const val EXTRA_ID = "video_id"
    }

    private lateinit var web: WebView
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(EXTRA_ID)?.takeIf { it.matches(Regex("[A-Za-z0-9_-]{11}")) }
            ?: return finish()
        setContentView(R.layout.activity_web_player)
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        PlayerHolder.pause() // only one video at a time
        web = findViewById<WebView>(R.id.web).apply {
            setBackgroundColor(0xFF000000.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webChromeClient = object : WebChromeClient() {
                // The player's own full-screen button.
                override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                    customView = view
                    customCallback = callback
                    (window.decorView as FrameLayout).addView(view, FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                    bars(show = false)
                }

                override fun onHideCustomView() = exitCustomView()
            }
        }
        // YouTube's IFrame Player API: tells us the title once it plays (for History)
        // and gives clear error codes instead of a silent black box.
        val html = """
            <html><head><meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="referrer" content="strict-origin-when-cross-origin"></head>
            <body style="margin:0;background:#000">
            <div id="player" style="position:fixed;inset:0;width:100%;height:100%"></div>
            <script>
            var saved = false;
            function onYouTubeIframeAPIReady() {
              new YT.Player('player', {
                width: '100%', height: '100%', videoId: '$id', host: 'https://www.youtube-nocookie.com',
                playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
                events: {
                  onStateChange: function(e) {
                    if (e.data == 1 && !saved) {
                      saved = true;
                      var d = e.target.getVideoData() || {};
                      MB.played(d.title || '', d.author || '', Math.round(e.target.getDuration() || 0));
                    }
                  },
                  onError: function(e) { MB.error(e.data); }
                }
              });
            }
            </script>
            <script src="https://www.youtube.com/iframe_api"></script>
            </body></html>
        """.trimIndent()
        web.addJavascriptInterface(Bridge(id), "MB")
        // A real https origin is needed, or YouTube refuses to load the embed.
        web.loadDataWithBaseURL("https://mbplayer.app/", html, "text/html", "utf-8", null)
        setUpTopBar()
        layoutFor(resources.configuration)
    }

    /** Called from the page: adds the video to History once it starts, shows player errors. */
    inner class Bridge(private val id: String) {
        @JavascriptInterface
        fun played(title: String, author: String, seconds: Int) = runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            Library.addToHistory(this@WebPlayerActivity, Video(
                url = "https://www.youtube.com/watch?v=$id",
                title = title.ifBlank { "YouTube video" },
                uploader = author.ifBlank { null },
                thumb = "https://i.ytimg.com/vi/$id/hqdefault.jpg",
                duration = seconds.toLong()))
        }

        @JavascriptInterface
        fun error(code: Int) = runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            findViewById<TextView>(R.id.webNote).text = when (code) {
                2 -> "This link doesn't point to a valid video."
                5 -> "The video couldn't play on this device. Try again."
                100 -> "This video was removed or is private."
                101, 150 -> "The owner doesn't allow this video outside the YouTube app."
                153 -> "YouTube didn't accept the player. Close and try again."
                else -> "YouTube couldn't play this video (error $code)."
            }
            findViewById<View>(R.id.webNote).visibility = View.VISIBLE
        }
    }

    private fun exitCustomView() {
        customView?.let { (window.decorView as FrameLayout).removeView(it) }
        customView = null
        customCallback?.onCustomViewHidden()
        customCallback = null
        layoutFor(resources.configuration)
    }

    private fun bars(show: Boolean) {
        val c = WindowCompat.getInsetsController(window, window.decorView)
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (show) c.show(WindowInsetsCompat.Type.systemBars()) else c.hide(WindowInsetsCompat.Type.systemBars())
    }

    /** Upright: tabs on top, 16:9 video. Turned: video fills the screen. */
    private fun layoutFor(config: Configuration) {
        val full = config.orientation == Configuration.ORIENTATION_LANDSCAPE
        findViewById<View>(R.id.playerTopBar).visibility = if (full) View.GONE else View.VISIBLE
        findViewById<View>(R.id.webNote).visibility = if (full) View.GONE else View.VISIBLE
        findViewById<View>(R.id.webSpacer).visibility = if (full) View.GONE else View.VISIBLE
        val lp = web.layoutParams as LinearLayout.LayoutParams
        if (full) { lp.height = 0; lp.weight = 1f } else {
            lp.height = resources.displayMetrics.widthPixels * 9 / 16; lp.weight = 0f
        }
        web.layoutParams = lp
        bars(show = !full)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (customView == null) layoutFor(newConfig)
    }

    private fun setUpTopBar() {
        mapOf(R.id.pTabHome to "HOME", R.id.pTabReels to "REELS", R.id.pTabSubs to "SUBS",
            R.id.pTabHistory to "HISTORY", R.id.pTabSaved to "SAVED", R.id.pTabSettings to "SETTINGS"
        ).forEach { (vid, name) -> findViewById<View>(vid).setOnClickListener { goToList(name, null) } }
        findViewById<EditText>(R.id.playerSearch).setOnEditorActionListener { v, actionId, _ ->
            if (actionId != EditorInfo.IME_ACTION_SEARCH) return@setOnEditorActionListener false
            val q = v.text.toString().trim()
            if (q.isNotEmpty()) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                goToList(null, q)
            }
            true
        }
    }

    private fun goToList(tab: String?, query: String?) {
        MainActivity.pendingTab = tab
        MainActivity.pendingQuery = query
        startActivity(Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        finish()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (customView != null) exitCustomView() else super.onBackPressed()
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
