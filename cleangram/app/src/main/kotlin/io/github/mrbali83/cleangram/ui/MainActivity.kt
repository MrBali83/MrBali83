package io.github.mrbali83.cleangram.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.ScriptHandler
import com.google.android.material.bottomsheet.BottomSheetDialog
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.mrbali83.cleangram.BuildConfig
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.HeaderPillScript
import io.github.mrbali83.cleangram.core.PageScripts
import io.github.mrbali83.cleangram.databinding.ActivityMainBinding
import io.github.mrbali83.cleangram.databinding.SheetMenuBinding
import io.github.mrbali83.cleangram.web.CleanWebViewClient

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var client: CleanWebViewClient
    private var applied: CleanSettings? = null
    private var startScript: ScriptHandler? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val app get() = application as CleanGramApp

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        fileCallback = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        binding.root.applySystemBarPadding()
        binding.menuButton.setOnClickListener { showMenu() }
        binding.counter.setOnClickListener { startActivity(Intent(this, NetworkLogActivity::class.java)) }
        updateCounter()

        client = CleanWebViewClient(
            context = this,
            log = app.networkLog,
            onLoadingChanged = { loading ->
                binding.progress.visibility = if (loading) View.VISIBLE else View.GONE
                if (!loading) updateCounter()
            },
            onRequestLogged = { scheduleCounterUpdate() },
        )
        setUpWebView(binding.webView)
        applySettings(app.settings.load(), reload = false)

        if (savedInstanceState == null || binding.webView.restoreState(savedInstanceState) == null) {
            binding.webView.loadUrl(HOME)
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (binding.webView.canGoBack()) {
                    binding.webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setUpWebView(web: WebView) {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        with(web.settings) {
            javaScriptEnabled = true // instagram.com does not work without it
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            mediaPlaybackRequiresUserGesture = true
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            // Lets the site follow the app's light/dark theme.
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(web.settings, true)
        }
        web.webViewClient = client
        setUpHeaderButton(web)
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                binding.progress.setProgressCompat(newProgress, true)
            }

            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams,
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    pickFiles.launch(params.createIntent())
                    true
                } catch (_: Exception) {
                    fileCallback = null
                    false
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (app.consumeWebReset()) {
            binding.webView.clearCache(true)
            binding.webView.clearHistory()
            binding.webView.loadUrl(HOME)
        }
        applySettings(app.settings.load(), reload = true)
        updateCounter()
    }

    private fun applySettings(settings: CleanSettings, reload: Boolean) {
        if (settings == applied) return
        val first = applied == null
        applied = settings
        client.update(settings)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            startScript?.remove()
            startScript = WebViewCompat.addDocumentStartJavaScript(binding.webView, PageScripts.build(settings), ORIGINS)
        }
        DebugLog.d("Main", "settings applied: $settings")
        if (reload && !first) binding.webView.reload()
    }

    /**
     * The page shows CleanGram's button next to "For you" and talks to the
     * app over a channel that only instagram.com may use. Where the page
     * has no such header, or the WebView is too old, the app's own bar shows.
     */
    private fun setUpHeaderButton(web: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            binding.bar.visibility = View.VISIBLE
            return
        }
        binding.bar.visibility = View.GONE
        WebViewCompat.addWebMessageListener(web, HeaderPillScript.CHANNEL, ORIGINS) { _, message, _, isMainFrame, _ ->
            if (!isMainFrame) return@addWebMessageListener
            when (message.data) {
                "menu" -> showMenu()
                "anchor:1" -> setBarVisible(false)
                "anchor:0" -> setBarVisible(true)
            }
        }
    }

    private val showBar = Runnable { binding.bar.visibility = View.VISIBLE }

    private fun setBarVisible(visible: Boolean) {
        binding.bar.removeCallbacks(showBar)
        if (visible) {
            // Short delay so the bar doesn't flash while the feed header loads.
            binding.bar.postDelayed(showBar, 700)
        } else {
            binding.bar.visibility = View.GONE
            pushCountToPage()
        }
    }

    private fun pushCountToPage() {
        binding.webView.evaluateJavascript("window.__cgCount && window.__cgCount(${app.networkLog.blockedCount})", null)
    }

    private var counterUpdatePending = false

    /** Called from the WebView's network thread; coalesces UI updates. */
    private fun scheduleCounterUpdate() {
        if (counterUpdatePending) return
        counterUpdatePending = true
        binding.counter.postDelayed({
            counterUpdatePending = false
            updateCounter()
        }, 500)
    }

    private fun updateCounter() {
        val blocked = app.networkLog.blockedCount.toInt()
        binding.counter.text = resources.getQuantityString(R.plurals.blocked_count, blocked, blocked)
        pushCountToPage()
    }

    private fun showMenu() {
        val sheet = BottomSheetDialog(this)
        val view = SheetMenuBinding.inflate(layoutInflater)
        view.sheetCount.text = app.networkLog.blockedCount.toString()
        view.sheetDetail.text = getString(R.string.sheet_detail, app.networkLog.allowedCount)
        view.sheetVersion.text = getString(R.string.version_line, BuildConfig.VERSION_NAME)
        fun item(v: View, action: () -> Unit) = v.setOnClickListener { sheet.dismiss(); action() }
        item(view.itemHome) { binding.webView.loadUrl(HOME) }
        item(view.itemRefresh) { binding.webView.reload() }
        item(view.itemNetwork) { startActivity(Intent(this, NetworkLogActivity::class.java)) }
        item(view.itemSettings) { startActivity(Intent(this, SettingsActivity::class.java)) }
        sheet.setContentView(view.root)
        sheet.show()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        binding.webView.saveState(outState)
    }

    override fun onDestroy() {
        startScript?.remove()
        binding.webView.destroy()
        super.onDestroy()
    }

    private companion object {
        const val HOME = "https://www.instagram.com/"
        val ORIGINS = setOf("https://www.instagram.com", "https://instagram.com")
    }
}
