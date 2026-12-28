package com.mbplayer.app

import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

/**
 * The ⚙ Settings sheets. Shared by the list and the player, so opening Settings from the
 * player keeps the video playing full size instead of shrinking it to the floating window.
 * Create it as a property of the activity (the file pickers must be registered before onStart).
 */
class SettingsMenu(
    private val activity: AppCompatActivity,
    private val onLinkSetup: () -> Unit,
    private val onImported: () -> Unit = {},
    private val onResetGrid: () -> Unit = {},
) {
    private fun toast(text: String) = Toast.makeText(activity, text, Toast.LENGTH_LONG).show()

    private val exportFile = activity.registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri ?: return@registerForActivityResult
        runCatching {
            activity.contentResolver.openOutputStream(uri)!!.use { it.write(Library.exportJson(activity).toByteArray()) }
        }.onSuccess { toast("Backup saved") }.onFailure { toast("Export failed: ${it.message}") }
    }

    private val googleConsent = activity.registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r ->
        CloudSync.onResult(activity, r.data)
    }

    private val importFile = activity.registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri ?: return@registerForActivityResult
        runCatching {
            val text = activity.contentResolver.openInputStream(uri)!!.use { it.readBytes().decodeToString() }
            Library.importJson(activity, text)
        }.onSuccess { (subs, videos) ->
            toast("Imported $subs channels, $videos videos")
            onImported()
        }.onFailure { toast("Not a valid MBplayer backup") }
    }

    /** Main page: header, updates, default links, categories (Backup lives inside categories). */
    fun show() {
        val version = runCatching { activity.packageManager.getPackageInfo(activity.packageName, 0).versionName }.getOrNull() ?: ""
        Sheet.menu(activity, null, listOf(
            Sheet.Row.Action("Check for updates") { Updater.check(activity, silent = false) },
            Sheet.Row.Action("Make MBplayer the default for YouTube links") { onLinkSetup() },
            Sheet.Row.Action("⚙  Settings categories  ›") { showCategories() },
        ), header = { close -> header(version, close) })
    }

    /** "Settings [V13.0] by: MrBali83.eu" with each part tappable on its own. */
    private fun header(version: String, close: () -> Unit): View {
        fun dp(v: Int) = (v * activity.resources.displayMetrics.density).toInt()
        val text = android.text.SpannableStringBuilder()
        fun part(label: String, color: Int, bold: Boolean, onTap: () -> Unit) {
            val start = text.length
            text.append(label)
            text.setSpan(object : android.text.style.ClickableSpan() {
                override fun onClick(widget: View) { close(); onTap() }
                override fun updateDrawState(ds: android.text.TextPaint) { ds.color = color; ds.isUnderlineText = false }
            }, start, text.length, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            if (bold) text.setSpan(android.text.style.StyleSpan(android.graphics.Typeface.BOLD), start, text.length, 0)
        }
        part("Settings", 0xFFFFFFFF.toInt(), true) { showCategories() }
        text.append("  ")
        part("[V$version]", 0xFFE53935.toInt(), true) { showVersionHistory() }
        text.append("  by: ")
        part("MrBali83.eu", 0xFF64B5F6.toInt(), false) {
            runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://mrbali83.eu"))) }
                .onFailure { toast("Visit MrBali83.eu") }
        }
        return TextView(activity).apply {
            this.text = text
            setTextColor(0xFFBBBBBB.toInt())
            textSize = 18f
            maxLines = 2
            movementMethod = android.text.method.LinkMovementMethod.getInstance()
            highlightColor = 0x33FFFFFF
            setPadding(dp(20), dp(4), dp(20), dp(10))
        }
    }

    private fun showCategories() {
        val back = { showCategories() }
        Sheet.menu(activity, "Settings", back = { show() }, rows = listOf(
            Sheet.Row.Action("🎨  Display & buttons  ›") { showDisplayMenu(back) },
            Sheet.Row.Action("⏭  Skip sponsors & marketing  ›") { showSkipMenu(back) },
            Sheet.Row.Action("💾  Backup / Import / Export / Offline  ›") { showBackupMenu(back) },
            Sheet.Row.Action("🩺  Error monitoring & stats  ›") { ErrorLog.showMenu(activity, back) },
        ))
    }

    /** Every on/off for what you see: previews, video info, buttons and Reels, in one list. */
    private fun showDisplayMenu(back: () -> Unit) {
        Sheet.menu(activity, "Display & buttons", back = back, rows = listOf(
            Sheet.Row.Toggle("Upload date and time", Prefs.SHOW_DATE, "On previews and under the video"),
            Sheet.Row.Toggle("View count", Prefs.SHOW_VIEWS, "Under the video"),
            Sheet.Row.Toggle("Video length on previews", Prefs.SHOW_LENGTH),
            Sheet.Row.Toggle("Buttons on video cards", Prefs.CARD_BUTTONS, "⊘ ↗ Subscribe under each preview"),
            Sheet.Row.Toggle("👍 Like button", Prefs.LIKE, "Shows likes; tap saves to your Liked videos"),
            Sheet.Row.Toggle("👎 Dislike button", Prefs.DISLIKE, "Shows dislikes; tap hides the video from suggestions"),
            Sheet.Row.Toggle("↗ Share button", Prefs.SHARE),
            Sheet.Row.Toggle("📺 Play on TV button", Prefs.TV),
            Sheet.Row.Toggle("⊘ Don't show content like this", Prefs.NOPE, "Button on previews and under the video"),
            Sheet.Row.Toggle("Open vertical videos as Reels", Prefs.REELS_AUTO,
                "Upright videos play full screen in Reels; normal videos play normally"),
            Sheet.Row.Action("Reset preview size (undo pinch)") {
                activity.getSharedPreferences("grid", AppCompatActivity.MODE_PRIVATE).edit().clear().apply()
                onResetGrid()
                toast("Preview size reset")
            },
        ))
    }

    /** SponsorBlock: every kind of segment to skip inside videos, in one list. */
    private fun showSkipMenu(back: () -> Unit) {
        Sheet.menu(activity, "Skip sponsors & marketing", back = back, rows = listOf(
            Sheet.Row.Toggle("Sponsors", Prefs.SKIP_SPONSOR, "Paid sponsor segments"),
            Sheet.Row.Toggle("Self-promotion / marketing", Prefs.SKIP_SELFPROMO, "Creator's own merch, products and ads"),
            Sheet.Row.Toggle("Like / subscribe reminders", Prefs.SKIP_INTERACTION),
            Sheet.Row.Toggle("Intros", Prefs.SKIP_INTRO),
            Sheet.Row.Toggle("End cards / outros", Prefs.SKIP_OUTRO),
        ))
    }

    private fun showBackupMenu(back: () -> Unit) {
        val google = if (CloudSync.isOn(activity)) {
            val last = CloudSync.lastSync(activity)
            val whenText = if (last == 0L) "not yet" else android.text.format.DateUtils.getRelativeTimeSpanString(last).toString()
            listOf(
                Sheet.Row.Action("☁  Google Online Backup: ON · Sync now ($whenText)") { CloudSync.sync(activity, force = true) },
                Sheet.Row.Action("☁  Sign out of Google (keeps data on this phone)") { CloudSync.signOut(activity) },
            )
        } else listOf(Sheet.Row.Action("☁  Google Online Backup: sign in with Google") { signInGoogle() })
        Sheet.menu(activity, "Backup / Import / Export / Offline", back = back, rows = listOf(
            Sheet.Row.Action("⬆  Export backup to file (offline)") { exportFile.launch("mbplayer-backup.json") },
            Sheet.Row.Action("⬇  Import backup from file (offline)") {
                importFile.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
            },
        ) + google)
    }

    private fun signInGoogle() = CloudSync.signIn(activity) { sender ->
        googleConsent.launch(IntentSenderRequest.Builder(sender).build())
    }

    private fun showVersionHistory() {
        val text = runCatching { activity.assets.open("CHANGELOG.md").bufferedReader().use { it.readText() } }.getOrDefault("")
            .lines()
            .filterNot { it.startsWith("# ") || it.startsWith("<!--") }
            .joinToString("\n") { line ->
                when {
                    line.startsWith("## ") -> "Version " + line.removePrefix("## ").trim()
                    line.startsWith("- ") -> "• " + line.removePrefix("- ")
                    else -> line
                }
            }.trim()
        Sheet.message(activity, "What's new", text.ifEmpty { "No version notes found." })
    }
}
