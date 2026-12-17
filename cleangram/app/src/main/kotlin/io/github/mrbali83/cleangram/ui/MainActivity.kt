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
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.mrbali83.cleangram.BuildConfig
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.CosmeticScript
import io.github.mrbali83.cleangram.databinding.ActivityMainBinding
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
        binding.toolbar.setOnMenuItemClickListener { onMenu(it.itemId) }

        client = CleanWebViewClient(this, app.networkLog) { loading ->
            binding.progress.visibility = if (loading) View.VISIBLE else View.GONE
        }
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
    }

    private fun applySettings(settings: CleanSettings, reload: Boolean) {
        if (settings == applied) return
        val first = applied == null
        applied = settings
        client.update(settings)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            startScript?.remove()
            val js = CosmeticScript.build(settings)
            startScript = if (js.isEmpty()) null else WebViewCompat.addDocumentStartJavaScript(binding.webView, js, ORIGINS)
        }
        DebugLog.d("Main", "settings applied: $settings")
        if (reload && !first) binding.webView.reload()
    }

    private fun onMenu(id: Int): Boolean {
        when (id) {
            R.id.action_home -> binding.webView.loadUrl(HOME)
            R.id.action_refresh -> binding.webView.reload()
            R.id.action_network -> startActivity(Intent(this, NetworkLogActivity::class.java))
            R.id.action_settings -> startActivity(Intent(this, SettingsActivity::class.java))
            else -> return false
        }
        return true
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
