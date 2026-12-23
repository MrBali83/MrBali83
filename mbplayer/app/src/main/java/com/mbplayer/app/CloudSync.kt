package com.mbplayer.app

import android.app.Activity
import android.content.Context
import android.content.IntentSender
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * Google sync: MBplayer's own subscriptions, history and playlists, kept in the app's hidden
 * folder on the user's Google Drive (drive.appdata scope only: no YouTube data, no other files).
 */
object CloudSync {
    private const val SCOPE = "https://www.googleapis.com/auth/drive.appdata"
    private const val FILE = "mbplayer-sync.json"
    private val http: OkHttpClient by lazy { OkDownloader.client.newBuilder().build() } // shares connections/threads
    private val JSON = "application/json; charset=utf-8".toMediaType()

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("cloud", Context.MODE_PRIVATE)
    fun isOn(ctx: Context) = prefs(ctx).getBoolean("on", false)
    fun lastSync(ctx: Context) = prefs(ctx).getLong("last", 0L)
    private var busy = false
    private var lastRun = 0L

    private fun request() = AuthorizationRequest.builder()
        .setRequestedScopes(listOf(Scope(SCOPE))).build()

    /**
     * Asks Google for access. [askUser] is called with the consent screen when the user
     * must pick an account or agree; then [onResult] finishes the sign-in.
     */
    fun signIn(activity: Activity, askUser: (IntentSender) -> Unit) {
        Identity.getAuthorizationClient(activity).authorize(request())
            .addOnSuccessListener { r ->
                if (r.hasResolution()) r.pendingIntent?.intentSender?.let(askUser)
                else finishSignIn(activity, r)
            }
            .addOnFailureListener { e -> toast(activity, "Google sign-in failed: ${e.message}") }
    }

    fun onResult(activity: Activity, data: android.content.Intent?) {
        runCatching { Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data) }
            .onSuccess { finishSignIn(activity, it) }
            .onFailure { toast(activity, "Google sign-in cancelled") }
    }

    private fun finishSignIn(activity: Activity, r: AuthorizationResult) {
        val token = r.accessToken ?: return toast(activity, "Google sign-in failed")
        prefs(activity).edit().putBoolean("on", true).apply()
        toast(activity, "Signed in. Syncing…")
        run(activity, token, loud = true)
    }

    fun signOut(ctx: Context) {
        prefs(ctx).edit().clear().apply()
        toast(ctx, "Google sync is off. Your data stays on this phone.")
    }

    /** Quiet sync (app opened / closed); at most once a minute unless [force]. */
    fun sync(activity: Activity, force: Boolean = false) {
        if (!isOn(activity) || busy) return
        val now = System.currentTimeMillis()
        if (!force && now - lastRun < 60_000 && Library.changedAt(activity) <= lastSync(activity)) return
        lastRun = now
        Identity.getAuthorizationClient(activity).authorize(request())
            .addOnSuccessListener { r ->
                val token = r.accessToken
                if (token != null && !r.hasResolution()) run(activity, token, loud = force)
                else if (force) toast(activity, "Sign in to Google again in Settings")
            }
            .addOnFailureListener { if (force) toast(activity, "Couldn't reach Google: ${it.message}") }
    }

    private fun run(ctx: Context, token: String, loud: Boolean) {
        if (busy) return
        busy = true
        val app = ctx.applicationContext
        thread {
            val result = runCatching { exchange(app, token) }
            busy = false
            if (loud) android.os.Handler(android.os.Looper.getMainLooper()).post {
                result.onSuccess { toast(app, "Synced with Google ✓") }
                    .onFailure { toast(app, "Sync failed: ${it.message}") }
            }
        }
    }

    /** Download → combine with this phone → upload. */
    private fun exchange(ctx: Context, token: String) {
        val last = lastSync(ctx)
        val id = findFile(token)
        if (id != null) {
            val remote = JSONObject(get(token, "https://www.googleapis.com/drive/v3/files/$id?alt=media"))
            if (remote.optLong("savedAt") > last) {
                // Changed on another device. If this phone changed too, combine both;
                // otherwise take the cloud copy as it is (so removals carry over).
                if (Library.changedAt(ctx) > last) Library.importJson(ctx, remote.toString())
                else Library.replaceJson(ctx, remote.toString())
            } else if (Library.changedAt(ctx) <= last) {
                prefs(ctx).edit().putLong("last", System.currentTimeMillis()).apply()
                return // nothing new on either side
            }
        }
        val now = System.currentTimeMillis()
        val body = JSONObject(Library.exportJson(ctx)).put("savedAt", now).toString()
        if (id == null) {
            val meta = JSONObject().put("name", FILE).put("parents", org.json.JSONArray().put("appDataFolder")).toString()
            val multipart = MultipartBody.Builder().setType("multipart/related".toMediaType())
                .addPart(meta.toRequestBody(JSON)).addPart(body.toRequestBody(JSON)).build()
            call(token, Request.Builder().url("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart").post(multipart))
        } else {
            call(token, Request.Builder().url("https://www.googleapis.com/upload/drive/v3/files/$id?uploadType=media")
                .patch(body.toRequestBody(JSON)))
        }
        prefs(ctx).edit().putLong("last", now).apply()
    }

    private fun findFile(token: String): String? {
        val q = java.net.URLEncoder.encode("name='$FILE'", "UTF-8")
        val files = JSONObject(get(token, "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id)&q=$q"))
            .optJSONArray("files") ?: return null
        return if (files.length() > 0) files.getJSONObject(0).getString("id") else null
    }

    private fun get(token: String, url: String) = call(token, Request.Builder().url(url).get())

    private fun call(token: String, b: Request.Builder): String =
        http.newCall(b.header("Authorization", "Bearer $token").build()).execute().use { r ->
            val text = r.body?.string().orEmpty()
            if (!r.isSuccessful) error("Google said ${r.code}")
            text
        }

    private fun toast(ctx: Context, msg: String) =
        android.widget.Toast.makeText(ctx.applicationContext, msg, android.widget.Toast.LENGTH_LONG).show()
}
