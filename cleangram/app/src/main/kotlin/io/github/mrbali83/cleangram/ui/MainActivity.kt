package io.github.mrbali83.cleangram.ui

import android.Manifest
import android.annotation.SuppressLint
import android.app.PictureInPictureParams
import android.content.res.Configuration
import android.util.Rational
import android.content.pm.PackageManager
import android.os.Build
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.view.View
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.ScriptHandler
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.progressindicator.LinearProgressIndicator
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.mrbali83.cleangram.BuildConfig
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.HeaderPillScript
import io.github.mrbali83.cleangram.core.InterfaceScript
import io.github.mrbali83.cleangram.core.MediaSave
import io.github.mrbali83.cleangram.core.NetworkEntry
import io.github.mrbali83.cleangram.core.PageScripts
import io.github.mrbali83.cleangram.core.UpdateInfo
import io.github.mrbali83.cleangram.core.UserAgent
import io.github.mrbali83.cleangram.data.UpdateChecker
import io.github.mrbali83.cleangram.data.MediaDownloader
import io.github.mrbali83.cleangram.data.ReelSaver
import io.github.mrbali83.cleangram.data.UpdateInstaller
import io.github.mrbali83.cleangram.databinding.ActivityMainBinding
import io.github.mrbali83.cleangram.databinding.SheetMenuBinding
import io.github.mrbali83.cleangram.web.CleanWebViewClient
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var client: CleanWebViewClient
    private var applied: CleanSettings? = null
    private var startScript: ScriptHandler? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val app get() = application as CleanGramApp

    private var cameraFile: File? = null

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        fileCallback?.onReceiveValue(pickedUris(result.resultCode, result.data))
        fileCallback = null
        cameraFile = null
    }

    /** Photos picked from the gallery (one or several), or the photo just taken with the camera. */
    private fun pickedUris(resultCode: Int, data: Intent?): Array<Uri>? {
        if (resultCode != RESULT_OK) return null
        val clip = data?.clipData
        if (clip != null && clip.itemCount > 0) return Array(clip.itemCount) { clip.getItemAt(it).uri }
        data?.data?.let { return arrayOf(it) }
        val shot = cameraFile?.takeIf { it.length() > 0 } ?: return null
        return arrayOf(FileProvider.getUriForFile(this, "$packageName.files", shot))
    }

    private fun fileChooserIntent(params: WebChromeClient.FileChooserParams): Intent {
        val pick = params.createIntent().apply {
            if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        val types = params.acceptTypes.joinToString(",").lowercase()
        val wantsImages = types.isBlank() || "image" in types || "*/*" in types
        val camera = if (wantsImages) cameraIntent() else null
        return Intent.createChooser(pick, getString(R.string.choose_photo)).apply {
            if (camera != null) putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
        }
    }

    private fun cameraIntent(): Intent? = runCatching {
        val dir = File(cacheDir, "camera").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val file = File(dir, "photo-${System.currentTimeMillis()}.jpg")
        cameraFile = file
        val uri = FileProvider.getUriForFile(this, "$packageName.files", file)
        Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
            putExtra(MediaStore.EXTRA_OUTPUT, uri)
            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }.getOrNull()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyAccent()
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
            onRendererGone = { runOnUiThread { recreate() } },
        )
        setUpWebView(binding.webView)
        applySettings(app.settings.load(), reload = false)

        if (savedInstanceState == null || binding.webView.restoreState(savedInstanceState) == null) {
            binding.webView.loadUrl(instagramUrl(intent) ?: HOME)
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    hideCustomView()
                } else if (binding.webView.canGoBack()) {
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
            // Looks like Chrome to Instagram: no "Use the app" prompts, full chat features.
            userAgentString = UserAgent.clean(userAgentString)
        }
        // Smoother scrolling: draws a bit beyond the screen and keeps the page's renderer high priority.
        web.settings.offscreenPreRaster = true
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
        web.isVerticalScrollBarEnabled = false
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            // Lets the site follow the app's light/dark theme.
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(web.settings, true)
        }
        web.webViewClient = client
        setUpHeaderButton(web)
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: CustomViewCallback) = showCustomView(view, callback)

            override fun onHideCustomView() = hideCustomView()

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
                    pickFiles.launch(fileChooserIntent(params))
                    true
                } catch (_: Exception) {
                    fileCallback = null
                    false
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        instagramUrl(intent)?.let { binding.webView.loadUrl(it) }
    }

    /** A chat opened from the floating bubble ("Open in app"). */
    private fun instagramUrl(intent: Intent?): String? =
        intent?.dataString?.takeIf { it.startsWith("https://www.instagram.com/") }

    private fun openChatBubble() {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, R.string.chat_bubble_permission, Toast.LENGTH_LONG).show()
            runCatching {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            }
            return
        }
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            // Optional: only lets Android show the "bubble is on" notification with its Close button.
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7)
        }
        ChatBubbleService.start(this, binding.webView.url)
        moveTaskToBack(true)
    }

    override fun onResume() {
        super.onResume()
        binding.webView.onResume()
        refreshFromSettings()
    }

    override fun onPause() {
        // Pauses video and page timers in the background, but keeps playing in picture-in-picture.
        if (!isInPictureInPictureMode) binding.webView.onPause()
        super.onPause()
    }

    override fun onStop() {
        binding.webView.onPause()
        super.onStop()
    }

    private fun enterPip() {
        if (!packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) {
            toast(R.string.pip_unsupported)
            return
        }
        val params = PictureInPictureParams.Builder().setAspectRatio(Rational(9, 16)).build()
        runCatching { enterPictureInPictureMode(params) }.onFailure { toast(R.string.pip_unsupported) }
    }

    override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        if (isInPictureInPictureMode) binding.bar.visibility = View.GONE
        binding.webView.onResume()
    }

    // Full screen for videos that request it.
    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    private fun showCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
        if (customView != null) return callback.onCustomViewHidden()
        customView = view
        customViewCallback = callback
        (window.decorView as FrameLayout).addView(
            view,
            FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
        )
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    private fun hideCustomView() {
        val view = customView ?: return
        (window.decorView as FrameLayout).removeView(view)
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        WindowInsetsControllerCompat(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
    }

    private fun refreshFromSettings() {
        if (app.consumeWebReset()) {
            binding.webView.clearCache(true)
            binding.webView.clearHistory()
            binding.webView.loadUrl(HOME)
        }
        applySettings(app.settings.load(), reload = true)
        updateCounter()
    }

    /** "Reload without filters": pauses all filtering and page scripts until turned back on. */
    private var bypass = false

    private fun toggleBypass() {
        bypass = !bypass
        applied = null
        applySettings(app.settings.load(), reload = false)
        binding.webView.reload()
        if (bypass) toast(R.string.filters_off_toast)
    }

    private fun applySettings(settings: CleanSettings, reload: Boolean) {
        if (settings == applied) return
        val first = applied == null
        if (!first && settings.accent != applied?.accent) {
            recreate()
            return
        }
        with(binding.webView.settings) {
            textZoom = settings.textZoom
            setSupportZoom(settings.pinchZoom)
            builtInZoomControls = settings.pinchZoom
            displayZoomControls = false
        }
        applied = settings
        val effective = if (bypass) {
            settings.copy(hideSponsored = false, hideSuggested = false, hideAppBanners = false, blockTrackers = false, blockTelemetry = false, ghostMode = false)
        } else {
            settings
        }
        client.update(effective, scripts = !bypass)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            startScript?.remove()
            startScript = if (bypass) null else WebViewCompat.addDocumentStartJavaScript(binding.webView, PageScripts.build(settings), ORIGINS)
        }
        binding.webView.evaluateJavascript("window.__cgSetSpeed && window.__cgSetSpeed(${settings.playbackSpeed})", null)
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
            val data = message.data.orEmpty()
            if (data.startsWith("download-tracks:")) {
                saveReel(data.removePrefix("download-tracks:"))
                return@addWebMessageListener
            }
            if (data.startsWith("download:")) {
                saveMedia(data.removePrefix("download:"))
                return@addWebMessageListener
            }
            when (data) {
                "menu" -> showMenu()
                "anchor:1" -> setBarVisible(false)
                "anchor:0" -> setBarVisible(true)
                "download-stream" -> toast(R.string.save_stream)
                "download-none" -> toast(R.string.save_none)
                "ghost" -> {
                    app.networkLog.record(NetworkEntry(System.currentTimeMillis(), "instagram.com", "/story-seen", true, "ghost mode"))
                    scheduleCounterUpdate()
                }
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

    private val counterUpdatePending = AtomicBoolean(false)

    /** Called from WebView network threads; coalesces UI updates. */
    private fun scheduleCounterUpdate() {
        if (!counterUpdatePending.compareAndSet(false, true)) return
        binding.counter.postDelayed({
            counterUpdatePending.set(false)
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
        item(view.itemSave) { binding.webView.evaluateJavascript("window.__cgDownload && window.__cgDownload()", null) }
        view.itemSpeed.text = getString(R.string.playback_speed, formatSpeed(app.settings.load().playbackSpeed))
        item(view.itemSpeed) {
            val next = InterfaceScript.nextSpeed(app.settings.load().playbackSpeed)
            app.settings.save(app.settings.load().copy(playbackSpeed = next))
            applied = applied?.copy(playbackSpeed = next)
            binding.webView.evaluateJavascript("window.__cgSetSpeed && window.__cgSetSpeed($next)", null)
            Toast.makeText(this, getString(R.string.playback_speed, formatSpeed(next)), Toast.LENGTH_SHORT).show()
        }
        item(view.itemPip) { enterPip() }
        item(view.itemBubble) { openChatBubble() }
        view.itemBypass.setText(if (bypass) R.string.filters_back_on else R.string.reload_without_filters)
        item(view.itemBypass) { toggleBypass() }
        item(view.itemNetwork) { startActivity(Intent(this, NetworkLogActivity::class.java)) }
        item(view.itemSettings) {
            SettingsSheet(
                activity = this,
                onClearCache = {
                    binding.webView.clearCache(true)
                    File(cacheDir, "updates").deleteRecursively()
                },
                onClosed = { refreshFromSettings() },
            ).show()
        }
        item(view.itemUpdate) { checkForUpdates() }
        sheet.setContentView(view.root)
        sheet.show()
    }

    private fun checkForUpdates() {
        Toast.makeText(this, R.string.checking_updates, Toast.LENGTH_SHORT).show()
        val current = BuildConfig.VERSION_NAME
        Thread {
            val latest = UpdateChecker.fetchLatest()
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                when {
                    latest == null ->
                        Toast.makeText(this, R.string.update_failed, Toast.LENGTH_LONG).show()
                    UpdateInfo.isNewer(latest.version, current) ->
                        MaterialAlertDialogBuilder(this)
                            .setTitle(R.string.update_available_title)
                            .setMessage(getString(R.string.update_available_msg, latest.version, current))
                            .setPositiveButton(R.string.download) { _, _ -> openDownload(latest.downloadUrl) }
                            .setNegativeButton(R.string.later, null)
                            .show()
                    else ->
                        Toast.makeText(this, getString(R.string.up_to_date, current), Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private var pendingSaveUrl: String? = null

    private val storagePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val url = pendingSaveUrl
        pendingSaveUrl = null
        if (granted && url != null) saveMedia(url)
    }

    private fun saveMedia(url: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            pendingSaveUrl = url
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        val ok = runCatching {
            MediaDownloader.save(this, url, app.settings.load().downloadFolder, app.downloads)
        }.getOrDefault(false)
        toast(if (ok) R.string.saving_media else R.string.save_failed)
    }

    private fun saveReel(json: String) {
        val urls = runCatching {
            val arr = org.json.JSONArray(json)
            (0 until arr.length()).map { arr.getString(it) }
        }.getOrDefault(emptyList())
        if (MediaSave.trackCandidates(urls).isEmpty()) return toast(R.string.save_stream)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        val bar = LinearProgressIndicator(this).apply { isIndeterminate = false; max = 100 }
        val box = FrameLayout(this).apply {
            val pad = (24 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad / 2, pad, 0)
            addView(bar)
        }
        val dialog = MaterialAlertDialogBuilder(this)
            .setTitle(R.string.saving_reel)
            .setView(box)
            .setCancelable(false)
            .show()
        val folder = app.settings.load().downloadFolder
        Thread {
            val result = ReelSaver.save(this, urls, folder, app.downloads) { pct ->
                runOnUiThread { bar.setProgressCompat(pct.coerceIn(0, 100), true) }
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                dialog.dismiss()
                toast(
                    when (result) {
                        is ReelSaver.Result.Saved -> R.string.saving_media_done
                        ReelSaver.Result.NoVideo -> R.string.save_stream
                        ReelSaver.Result.Failed -> R.string.save_failed
                    },
                )
            }
        }.start()
    }

    private fun toast(res: Int) = Toast.makeText(this, res, Toast.LENGTH_LONG).show()

    /** Downloads the update and installs it in place with Android's installer. */
    private fun openDownload(url: String) {
        if (!packageManager.canRequestPackageInstalls()) {
            Toast.makeText(this, R.string.allow_installs, Toast.LENGTH_LONG).show()
            startActivity(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")),
            )
            return
        }
        val bar = LinearProgressIndicator(this).apply { isIndeterminate = false; max = 100 }
        val box = FrameLayout(this).apply {
            val pad = (24 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad / 2, pad, 0)
            addView(bar)
        }
        val dialog = MaterialAlertDialogBuilder(this)
            .setTitle(R.string.downloading_update)
            .setView(box)
            .setCancelable(false)
            .show()
        Thread {
            val apk = runCatching {
                UpdateInstaller.download(this, url) { pct -> runOnUiThread { bar.setProgressCompat(pct, true) } }
            }.getOrNull()
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                dialog.dismiss()
                if (apk == null || !UpdateInstaller.isOurApk(this, apk)) {
                    Toast.makeText(this, R.string.update_download_failed, Toast.LENGTH_LONG).show()
                } else {
                    runCatching { UpdateInstaller.install(this, apk) }.onFailure {
                        Toast.makeText(this, getString(R.string.update_install_failed, it.message.orEmpty()), Toast.LENGTH_LONG).show()
                    }
                }
            }
        }.start()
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
