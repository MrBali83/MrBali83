package io.github.mrbali83.cleangram.web

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.CleanSettings
import io.github.mrbali83.cleangram.core.Decision
import io.github.mrbali83.cleangram.core.Destination
import io.github.mrbali83.cleangram.core.NetworkEntry
import io.github.mrbali83.cleangram.core.NetworkLog
import io.github.mrbali83.cleangram.core.PageScripts
import io.github.mrbali83.cleangram.core.RequestFilter
import io.github.mrbali83.cleangram.core.UrlPolicy
import java.io.ByteArrayInputStream

/**
 * Keeps instagram.com inside the app, opens every other link in the
 * user's browser (with tracking removed), drops ad/tracker requests and
 * injects the element-hiding script.
 */
class CleanWebViewClient(
    private val context: Context,
    private val log: NetworkLog,
    private val onLoadingChanged: (Boolean) -> Unit,
    private val onRequestLogged: () -> Unit = {},
    private val onRendererGone: () -> Unit = {},
) : WebViewClient() {

    @Volatile private var filter = RequestFilter(CleanSettings())
    @Volatile private var policy = UrlPolicy(CleanSettings())
    @Volatile private var pageScript = PageScripts.build(CleanSettings())

    fun update(settings: CleanSettings, scripts: Boolean = true) {
        filter = RequestFilter(settings)
        policy = UrlPolicy(settings)
        pageScript = if (scripts) PageScripts.build(settings) else ""
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url.toString()
        if (policy.destination(url) == Destination.IN_APP) return false
        openExternally(url)
        return true
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val uri = request.url
        // Never block a page the user navigates to; only sub-resources.
        val decision = if (request.isForMainFrame) Decision.Allow else filter.evaluate(uri.toString())
        val blocked = decision is Decision.Block
        log.record(
            NetworkEntry(
                timeMillis = System.currentTimeMillis(),
                host = uri.host.orEmpty(),
                path = uri.path.orEmpty(),
                blocked = blocked,
                reason = (decision as? Decision.Block)?.reason,
            ),
        )
        onRequestLogged()
        if (!blocked) return null
        DebugLog.d("Filter", "blocked ${uri.host}${uri.path} (${(decision as Decision.Block).reason})")
        // First-party logging gets a harmless JSON reply so the page's code
        // never trips over an empty response; third-party trackers get 204.
        return if (decision.reason == "telemetry") {
            WebResourceResponse("application/json", "utf-8", 200, "OK", emptyMap(), ByteArrayInputStream("{}".toByteArray()))
        } else {
            WebResourceResponse("text/plain", "utf-8", 204, "No Content", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
        DebugLog.d("Web", "page started $url")
        onLoadingChanged(true)
    }

    override fun onPageFinished(view: WebView, url: String?) {
        DebugLog.d("Web", "page finished $url")
        onLoadingChanged(false)
        // Fallback for WebViews without document-start scripts; the script
        // guards itself so running twice is harmless.
        if (pageScript.isNotEmpty() && url != null && policy.destination(url) == Destination.IN_APP) {
            view.evaluateJavascript(pageScript, null)
        }
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (request.isForMainFrame) {
            DebugLog.d("Web", "load error ${error.errorCode} ${error.description}")
            Toast.makeText(context, R.string.load_error, Toast.LENGTH_LONG).show()
        }
    }

    /** WebView's renderer crashed or was killed for memory: recover instead of crashing the app. */
    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        DebugLog.d("Web", "renderer gone, crashed=${detail.didCrash()}")
        onRendererGone()
        return true
    }

    private fun openExternally(url: String) {
        val scheme = Uri.parse(url).scheme?.lowercase()
        val target = when (scheme) {
            "http", "https" -> policy.cleanOutbound(url)
            "mailto", "tel" -> url
            else -> {
                // intent://, app deep links etc. are ignored on purpose.
                DebugLog.d("Web", "ignored link with scheme $scheme")
                return
            }
        }
        DebugLog.d("Web", "opening externally: $target")
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(target))
            .addCategory(Intent.CATEGORY_BROWSABLE)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(context, R.string.no_browser, Toast.LENGTH_SHORT).show()
        }
    }
}
