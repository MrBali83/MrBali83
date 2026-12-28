package com.mbplayer.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.wifi.WifiManager
import android.widget.Toast
import com.google.android.gms.cast.MediaInfo
import com.google.android.gms.cast.MediaLoadRequestData
import com.google.android.gms.cast.MediaMetadata
import com.google.android.gms.cast.framework.CastContext
import com.google.android.gms.cast.framework.CastOptions
import com.google.android.gms.cast.framework.CastSession
import com.google.android.gms.cast.framework.OptionsProvider
import com.google.android.gms.cast.framework.SessionManagerListener
import com.google.android.gms.cast.framework.SessionProvider
import com.google.android.gms.cast.CastMediaControlIntent
import com.google.android.gms.common.images.WebImage
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamType
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.SocketTimeoutException
import java.net.URL
import kotlin.concurrent.thread
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody

/**
 * Play the current video on a TV:
 *  - Google Cast: Chromecast, Google TV, Android TV and TVs with "Chromecast built-in".
 *  - DLNA/UPnP: smart TVs on the same Wi-Fi (Samsung, LG, Sony, Philips, Panasonic…).
 *  - Screen mirroring (Smart View / Cast screen) for everything else.
 * The TV fetches the video itself, so it must be on the same Wi-Fi as the phone.
 */
object TvCast {
    class Media(val url: String, val mime: String, val title: String, val thumb: String?, val live: Boolean, val label: String)

    /**
     * What a TV can play by itself: YouTube's single-file stream (video + sound together), or the
     * live HLS stream. TVs can't use the split high-quality streams MBplayer plays on the phone.
     */
    fun mediaFor(info: StreamInfo): Media? {
        val thumb = info.thumbnails.maxByOrNull { it.height }?.url
        val live = info.streamType == StreamType.LIVE_STREAM || info.streamType == StreamType.AUDIO_LIVE_STREAM
        if (live && !info.hlsUrl.isNullOrEmpty())
            return Media(info.hlsUrl, "application/x-mpegURL", info.name, thumb, true, "live")
        val best = info.videoStreams
            .filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP && it.content.isNotEmpty() }
            .maxByOrNull { it.height.takeIf { h -> h > 0 } ?: it.itagItem?.height ?: 0 } ?: return null
        val h = best.height.takeIf { it > 0 } ?: best.itagItem?.height ?: 0
        return Media(best.content, best.format?.mimeType ?: "video/mp4", info.name, thumb, false,
            if (h > 0) "${h}p" else "")
    }

    private fun toast(ctx: Context, text: String) =
        Toast.makeText(ctx.applicationContext, text, Toast.LENGTH_LONG).show()

    // ---------------- Google Cast (Chromecast / Google TV / Android TV) ----------------

    private class Pending(val media: Media, val positionMs: Long, val onStarted: () -> Unit)
    private var pending: Pending? = null
    private fun startPending(session: CastSession) {
        val p = pending ?: return
        pending = null
        load(session, p.media, p.positionMs)
        p.onStarted()
    }
    private var listening = false

    private val sessionListener = object : SessionManagerListener<CastSession> {
        override fun onSessionStarted(session: CastSession, sessionId: String) = startPending(session)
        override fun onSessionResumed(session: CastSession, wasSuspended: Boolean) = startPending(session)
        override fun onSessionStartFailed(session: CastSession, error: Int) { pending = null }
        override fun onSessionStarting(session: CastSession) {}
        override fun onSessionEnding(session: CastSession) {}
        override fun onSessionEnded(session: CastSession, error: Int) {}
        override fun onSessionResuming(session: CastSession, sessionId: String) {}
        override fun onSessionResumeFailed(session: CastSession, error: Int) {}
        override fun onSessionSuspended(session: CastSession, reason: Int) {}
    }

    private fun castContext(ctx: Context): CastContext? =
        runCatching { @Suppress("DEPRECATION") CastContext.getSharedInstance(ctx) }.getOrNull()

    fun isCasting(ctx: Context) = castContext(ctx)?.sessionManager?.currentCastSession?.isConnected == true

    /** Shows the list of Cast devices (Chromecast, Google TV, Android TV); the video starts once one is picked. */
    fun chromecast(activity: Activity, media: Media, positionMs: Long, onStarted: () -> Unit) {
        val cast = castContext(activity) ?: return toast(activity, "Google Cast isn't available on this phone (needs Google Play services).")
        if (!listening) {
            cast.sessionManager.addSessionManagerListener(sessionListener, CastSession::class.java)
            listening = true
        }
        val session = cast.sessionManager.currentCastSession
        if (session?.isConnected == true) {
            load(session, media, positionMs); onStarted(); return
        }
        pending = Pending(media, positionMs, onStarted)
        val selector = cast.mergedSelector ?: return toast(activity, "No Cast devices found.")
        androidx.mediarouter.app.MediaRouteChooserDialog(activity).apply {
            routeSelector = selector
            show()
        }
    }

    private fun load(session: CastSession, m: Media, positionMs: Long) {
        val meta = MediaMetadata(MediaMetadata.MEDIA_TYPE_MOVIE).apply {
            putString(MediaMetadata.KEY_TITLE, m.title)
            m.thumb?.let { addImage(WebImage(Uri.parse(it))) }
        }
        val info = MediaInfo.Builder(m.url)
            .setStreamType(if (m.live) MediaInfo.STREAM_TYPE_LIVE else MediaInfo.STREAM_TYPE_BUFFERED)
            .setContentType(m.mime)
            .setMetadata(meta)
            .build()
        session.remoteMediaClient?.load(
            MediaLoadRequestData.Builder().setMediaInfo(info).setAutoplay(true)
                .setCurrentTime(if (m.live) 0 else positionMs).build()
        )
    }

    fun stopChromecast(ctx: Context) { castContext(ctx)?.sessionManager?.endCurrentSession(true) }

    // ---------------- DLNA / UPnP smart TVs ----------------

    class Tv(val name: String, val control: String)

    /** Who's playing via DLNA right now (for "Stop on TV"). */
    var dlnaTv: Tv? = null
        private set

    /** Looks for TVs on this Wi-Fi for ~3 seconds. Call off the main thread. */
    fun findTvs(ctx: Context): List<Tv> {
        val wifi = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        val lock = wifi.createMulticastLock("mbplayer-tv").apply { setReferenceCounted(false); acquire() }
        val locations = LinkedHashSet<String>()
        try {
            DatagramSocket().use { socket ->
                socket.soTimeout = 400
                val group = InetAddress.getByName("239.255.255.250")
                for (st in listOf("urn:schemas-upnp-org:service:AVTransport:1", "urn:schemas-upnp-org:device:MediaRenderer:1")) {
                    val msg = "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: $st\r\n\r\n"
                    val bytes = msg.toByteArray()
                    repeat(2) { socket.send(DatagramPacket(bytes, bytes.size, group, 1900)) }
                }
                val end = System.currentTimeMillis() + 3000
                val buf = ByteArray(4096)
                while (System.currentTimeMillis() < end) {
                    val packet = DatagramPacket(buf, buf.size)
                    try { socket.receive(packet) } catch (_: SocketTimeoutException) { continue }
                    String(packet.data, 0, packet.length).lineSequence()
                        .firstOrNull { it.startsWith("LOCATION:", true) }
                        ?.substringAfter(':')?.trim()?.let { locations += it }
                }
            }
        } finally { lock.release() }
        return locations.mapNotNull { loc -> runCatching { describe(loc) }.getOrNull() }.distinctBy { it.control }
    }

    private fun describe(location: String): Tv? {
        val xml = OkDownloader.client.newCall(okhttp3.Request.Builder().url(location).build()).execute()
            .use { it.body?.string() } ?: return null
        val name = Regex("<friendlyName>(.*?)</friendlyName>", RegexOption.DOT_MATCHES_ALL).find(xml)?.groupValues?.get(1)?.trim() ?: "TV"
        val service = Regex("<service>(.*?)</service>", RegexOption.DOT_MATCHES_ALL).findAll(xml)
            .map { it.groupValues[1] }.firstOrNull { it.contains("AVTransport") } ?: return null
        val control = Regex("<controlURL>(.*?)</controlURL>", RegexOption.DOT_MATCHES_ALL).find(service)?.groupValues?.get(1)?.trim() ?: return null
        val base = Regex("<URLBase>(.*?)</URLBase>").find(xml)?.groupValues?.get(1)?.trim() ?: location
        return Tv(unescape(name), URL(URL(base), control).toString())
    }

    private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")
    private fun unescape(s: String) = s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&amp;", "&")

    private fun soap(tv: Tv, action: String, args: String): Boolean {
        val body = "<?xml version=\"1.0\" encoding=\"utf-8\"?>" +
            "<s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\">" +
            "<s:Body><u:$action xmlns:u=\"urn:schemas-upnp-org:service:AVTransport:1\"><InstanceID>0</InstanceID>$args</u:$action></s:Body></s:Envelope>"
        val req = okhttp3.Request.Builder().url(tv.control)
            .header("SOAPACTION", "\"urn:schemas-upnp-org:service:AVTransport:1#$action\"")
            .post(body.toRequestBody("text/xml; charset=\"utf-8\"".toMediaType()))
            .build()
        return OkDownloader.client.newCall(req).execute().use { it.isSuccessful }
    }

    /** Sends the video to a DLNA TV. Call off the main thread. Returns an error text, or null when it plays. */
    fun playOnTv(tv: Tv, m: Media, positionMs: Long): String? = runCatching {
        val didl = "<DIDL-Lite xmlns=\"urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" " +
            "xmlns:upnp=\"urn:schemas-upnp-org:metadata-1-0/upnp/\"><item id=\"0\" parentID=\"-1\" restricted=\"1\">" +
            "<dc:title>${esc(m.title)}</dc:title><upnp:class>object.item.videoItem</upnp:class>" +
            "<res protocolInfo=\"http-get:*:${m.mime}:*\">${esc(m.url)}</res></item></DIDL-Lite>"
        runCatching { soap(tv, "Stop", "") }
        if (!soap(tv, "SetAVTransportURI", "<CurrentURI>${esc(m.url)}</CurrentURI><CurrentURIMetaData>${esc(didl)}</CurrentURIMetaData>"))
            return@runCatching "The TV refused the video."
        if (!soap(tv, "Play", "<Speed>1</Speed>")) return@runCatching "The TV didn't start playing."
        dlnaTv = tv
        val sec = positionMs / 1000
        if (!m.live && sec > 5) {
            Thread.sleep(2500) // most TVs only accept a jump once playback has begun
            runCatching { soap(tv, "Seek", "<Unit>REL_TIME</Unit><Target>%d:%02d:%02d</Target>".format(sec / 3600, sec / 60 % 60, sec % 60)) }
        }
        null
    }.getOrElse { "Couldn't reach the TV (${it.javaClass.simpleName})." }

    fun stopDlna() {
        val tv = dlnaTv ?: return
        dlnaTv = null
        thread { runCatching { soap(tv, "Stop", "") } }
    }

    // ---------------- Screen mirroring ----------------

    /** Opens Samsung Smart View or Android's "Cast screen", whichever this phone has. */
    fun mirror(activity: Activity) {
        val pm = activity.packageManager
        val tries = listOfNotNull(
            pm.getLaunchIntentForPackage("com.samsung.android.smartmirroring"),
            Intent("android.settings.CAST_SETTINGS"),
            Intent("android.settings.WIFI_DISPLAY_SETTINGS"),
        )
        if (tries.none { runCatching { activity.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess })
            toast(activity, "Swipe down from the top twice and tap Smart View (or Cast / Screen cast).")
    }
}

/** Google Cast settings: the standard receiver, which plays a video link sent by MBplayer. */
class CastOptionsProvider : OptionsProvider {
    override fun getCastOptions(context: Context): CastOptions =
        CastOptions.Builder().setReceiverApplicationId(CastMediaControlIntent.DEFAULT_MEDIA_RECEIVER_APPLICATION_ID).build()
    override fun getAdditionalSessionProviders(context: Context): List<SessionProvider>? = null
}
