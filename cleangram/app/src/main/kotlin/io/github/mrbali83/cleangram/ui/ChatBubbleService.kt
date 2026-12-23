package io.github.mrbali83.cleangram.ui

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.core.UserAgent
import io.github.mrbali83.cleangram.web.CleanWebViewClient
import kotlin.math.abs

/**
 * Floating chat bubble, like chat heads: a round button that stays on top
 * of other apps. Tap it to open your Instagram chats in a panel, tap again
 * to fold it away, long-press it (or tap Close) to remove it.
 * It only runs after you turn it on from the menu and allow "Display over
 * other apps"; it shows a notification while it is running.
 */
class ChatBubbleService : Service() {

    private lateinit var wm: WindowManager
    private var bubble: View? = null
    private var panel: View? = null
    private var web: WebView? = null
    private var url = INBOX

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP || !Settings.canDrawOverlays(this)) { stopSelf(); return START_NOT_STICKY }
        startInForeground()
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        intent?.getStringExtra(EXTRA_URL)?.let { url = it }
        if (bubble == null) addBubble()
        if (intent?.getBooleanExtra(EXTRA_OPEN, false) == true) openPanel()
        return START_NOT_STICKY
    }

    private fun startInForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.chat_bubble), NotificationManager.IMPORTANCE_MIN),
        )
        val stop = PendingIntent.getService(
            this, 1, Intent(this, ChatBubbleService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val n = Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_bubble)
            .setContentTitle(getString(R.string.chat_bubble_on))
            .setContentText(getString(R.string.chat_bubble_hint))
            .setOngoing(true)
            .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_bubble), getString(R.string.close), stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTE_ID, n)
        }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    @SuppressLint("ClickableViewAccessibility")
    private fun addBubble() {
        val size = dp(58)
        val icon = ImageView(this).apply {
            setImageResource(R.drawable.ic_bubble)
            imageTintList = android.content.res.ColorStateList.valueOf(0xFFFFFFFF.toInt())
            scaleType = ImageView.ScaleType.FIT_CENTER
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                intArrayOf(0xFFFEDA75.toInt(), 0xFFD62976.toInt(), 0xFF4F5BD5.toInt()),
            ).apply { shape = GradientDrawable.OVAL }
            clipToOutline = true
            elevation = dp(6).toFloat()
            contentDescription = getString(R.string.chat_bubble)
        }
        val lp = WindowManager.LayoutParams(
            size, size, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = resources.displayMetrics.widthPixels - size - dp(8)
            y = resources.displayMetrics.heightPixels / 4
        }
        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false
        icon.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = lp.x; startY = lp.y; moved = false }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX; val dy = e.rawY - downY
                    if (abs(dx) > dp(6) || abs(dy) > dp(6)) moved = true
                    if (moved) { lp.x = startX + dx.toInt(); lp.y = startY + dy.toInt(); wm.updateViewLayout(v, lp) }
                }
                MotionEvent.ACTION_UP -> if (moved) {
                    // Snap to the nearest side, like chat heads.
                    val w = resources.displayMetrics.widthPixels
                    lp.x = if (lp.x + size / 2 < w / 2) dp(8) else w - size - dp(8)
                    wm.updateViewLayout(v, lp)
                }
            }
            moved
        }
        icon.setOnClickListener { if (panel == null) openPanel() else closePanel() }
        icon.setOnLongClickListener { if (!moved) stopSelf(); true }
        wm.addView(icon, lp)
        bubble = icon
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openPanel() {
        if (panel != null) return
        val app = application as CleanGramApp
        val webView = web ?: WebView(this).also { w ->
            with(w.settings) {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                userAgentString = UserAgent.clean(userAgentString)
            }
            CookieManager.getInstance().setAcceptThirdPartyCookies(w, false)
            w.webViewClient = CleanWebViewClient(this, app.networkLog, {}).apply {
                update(app.settings.load(), scripts = false)
            }
            w.loadUrl(url)
            web = w
        }
        val bg = if (isNight()) 0xFF000000.toInt() else 0xFFFFFFFF.toInt()
        val fg = if (isNight()) 0xFFFFFFFF.toInt() else 0xFF000000.toInt()
        fun action(text: Int, onClick: () -> Unit) = TextView(this).apply {
            setText(text); setTextColor(fg); textSize = 15f
            setPadding(dp(14), dp(10), dp(14), dp(10))
            setOnClickListener { onClick() }
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(TextView(this@ChatBubbleService).apply {
                setText(R.string.messages); setTextColor(fg); textSize = 17f
                setPadding(dp(16), 0, 0, 0)
            }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            addView(action(R.string.open_in_app) { openInApp() })
            addView(action(R.string.close) { stopSelf() })
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable().apply { setColor(bg); cornerRadius = dp(18).toFloat() }
            clipToOutline = true
            elevation = dp(8).toFloat()
            addView(header)
            (webView.parent as? FrameLayout)?.removeView(webView)
            addView(FrameLayout(this@ChatBubbleService).apply { addView(webView) },
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.68).toInt(),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            horizontalMargin = 0.02f
            verticalMargin = 0.01f
        }
        wm.addView(box, lp)
        panel = box
        webView.onResume()
        // Keep the bubble above the panel.
        bubble?.let { b -> val blp = b.layoutParams; wm.removeView(b); wm.addView(b, blp) }
    }

    private fun closePanel() {
        web?.onPause()
        panel?.let { runCatching { wm.removeView(it) } }
        panel = null
    }

    private fun openInApp() {
        val current = web?.url ?: url
        startActivity(
            Intent(this, MainActivity::class.java)
                .setData(Uri.parse(current))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        )
        stopSelf()
    }

    private fun isNight() =
        (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
            android.content.res.Configuration.UI_MODE_NIGHT_YES

    override fun onDestroy() {
        closePanel()
        bubble?.let { runCatching { wm.removeView(it) } }
        bubble = null
        web?.destroy()
        web = null
        super.onDestroy()
    }

    companion object {
        const val INBOX = "https://www.instagram.com/direct/inbox/"
        private const val CHANNEL = "chat_bubble"
        private const val NOTE_ID = 7
        private const val EXTRA_URL = "url"
        private const val EXTRA_OPEN = "open"
        const val ACTION_STOP = "stop"

        /** Starts the bubble, opening [url] (a chat, or the inbox). */
        fun start(context: Context, url: String?) {
            val target = url?.takeIf { it.startsWith("https://www.instagram.com/direct/") } ?: INBOX
            context.startForegroundService(
                Intent(context, ChatBubbleService::class.java).putExtra(EXTRA_URL, target).putExtra(EXTRA_OPEN, true),
            )
        }
    }
}
