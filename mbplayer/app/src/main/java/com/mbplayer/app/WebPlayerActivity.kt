package com.mbplayer.app

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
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
        val html = """
            <html><body style="margin:0;background:#000">
            <iframe style="position:fixed;inset:0;width:100%;height:100%;border:0"
              src="https://www.youtube-nocookie.com/embed/$id?autoplay=1&playsinline=1&rel=0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
            </body></html>
        """.trimIndent()
        // A real https origin is needed, or YouTube refuses to load the embed.
        web.loadDataWithBaseURL("https://mbplayer.app/", html, "text/html", "utf-8", null)
        setUpTopBar()
        layoutFor(resources.configuration)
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
