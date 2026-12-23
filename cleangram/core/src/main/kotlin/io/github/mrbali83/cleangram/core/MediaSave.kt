package io.github.mrbali83.cleangram.core

import java.net.URI

/**
 * "Save" button for the photo or video currently on screen (story, reel,
 * post). It only saves media your account can already see and has already
 * loaded; it never fetches anything you couldn't open yourself.
 *
 * Limitation: videos Instagram streams in pieces (blob: URLs) can't be
 * saved as one file; the page reports that instead.
 */
object MediaSave {

    private val mediaHosts = listOf("cdninstagram.com", "fbcdn.net")

    const val DEFAULT_FOLDER = "CleanGram"

    /** Folder name inside Downloads: letters, digits, space, dot, dash, underscore; max 40. */
    fun sanitizeFolder(name: String): String {
        val clean = name.trim().replace(Regex("[^\\p{L}\\p{N} ._-]"), "").trim('.', ' ').take(40)
        return clean.ifEmpty { DEFAULT_FOLDER }
    }

    /** Only Instagram's own media CDN over HTTPS is accepted. */
    fun isAllowedUrl(url: String): Boolean {
        val uri = runCatching { URI(url) }.getOrNull() ?: return false
        val host = uri.host?.lowercase() ?: return false
        return uri.scheme == "https" && mediaHosts.any { host.matchesDomain(it) }
    }

    /**
     * Streamed videos load as byte ranges of a full track file
     * (…mp4?…&bytestart=0&byteend=999). Removing the range gives the whole
     * track that the player is already allowed to read.
     */
    fun fullTrackUrl(url: String): String {
        val q = url.indexOf('?')
        if (q < 0) return url
        val kept = url.substring(q + 1).split('&').filter {
            val key = it.substringBefore('=').lowercase()
            key != "bytestart" && key != "byteend"
        }
        return url.substring(0, q) + if (kept.isEmpty()) "" else "?" + kept.joinToString("&")
    }

    /** Valid, de-duplicated full-track URLs in the order given (newest first), max 6. */
    fun trackCandidates(urls: List<String>): List<String> =
        urls.map { fullTrackUrl(it) }.filter { isAllowedUrl(it) && pathOf(it).endsWith(".mp4") }.distinct().take(6)

    private fun pathOf(url: String) = runCatching { URI(url).path }.getOrNull().orEmpty().lowercase()

    /** File name like CleanGram_20261217_101500.mp4 based on the URL's extension. */
    fun fileName(url: String, timestamp: String): String {
        val path = runCatching { URI(url).path }.getOrNull().orEmpty().lowercase()
        val ext = when {
            path.endsWith(".mp4") -> "mp4"
            path.endsWith(".webp") -> "webp"
            path.endsWith(".png") -> "png"
            path.endsWith(".heic") -> "heic"
            else -> "jpg"
        }
        return "CleanGram_$timestamp.$ext"
    }

    fun build(): String = """
        (function () {
          if (window.__cgSave) return;
          window.__cgSave = true;
          // Keep enough resource entries to find the tracks of the video on screen.
          try { performance.setResourceTimingBufferSize(4000); } catch (e) {}
          try {
            performance.addEventListener('resourcetimingbufferfull', function () { performance.clearResourceTimings(); });
          } catch (e) {}
          function recentTracks() {
            var list = performance.getEntriesByType('resource').filter(function (e) {
              return /\.mp4(\?|$)/.test(e.name) && /(fbcdn\.net|cdninstagram\.com)\//.test(e.name);
            });
            list.sort(function (a, b) { return b.responseEnd - a.responseEnd; });
            return list.slice(0, 40).map(function (e) { return e.name; });
          }
          function post(m) { try { ${HeaderPillScript.CHANNEL}.postMessage(m); } catch (e) {} }
          function visibleArea(el) {
            var r = el.getBoundingClientRect();
            var w = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
            var h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
            return (w > 0 && h > 0) ? w * h : 0;
          }
          function srcOf(el) {
            if (el.tagName === 'VIDEO') {
              var s = el.currentSrc || el.src;
              if (!s) { var so = el.querySelector('source'); s = so && so.src; }
              return s || '';
            }
            return el.currentSrc || el.src || '';
          }
          var reserved = /^\/(explore|direct|accounts|reels?|stories|p|tv|about|legal|developer|web)\b/;
          function isProfile() { return /^\/[A-Za-z0-9._]{1,30}\/?$/.test(location.pathname) && !reserved.test(location.pathname); }
          function profilePic() {
            var imgs = document.querySelectorAll('header img');
            var best = null, size = 0;
            for (var i = 0; i < imgs.length; i++) {
              var r = imgs[i].getBoundingClientRect();
              if (r.width * r.height > size) { best = imgs[i]; size = r.width * r.height; }
            }
            return best;
          }
          window.__cgDownload = function () {
            if (isProfile()) {
              var pic = profilePic();
              var ps = pic && srcOf(pic);
              if (ps) { post('download:' + ps); return; }
            }
            var best = null, bestArea = 0;
            var els = document.querySelectorAll('video, img');
            for (var i = 0; i < els.length; i++) {
              var a = visibleArea(els[i]);
              if (els[i].tagName === 'VIDEO') a *= 1.2; // prefer the video over its poster image
              if (a > bestArea && a > 120 * 120) { best = els[i]; bestArea = a; }
            }
            if (!best) { post('download-none'); return; }
            var src = srcOf(best);
            if (!src) { post('download-none'); return; }
            if (src.indexOf('blob:') === 0) {
              var tracks = recentTracks();
              if (!tracks.length) { post('download-stream'); return; }
              post('download-tracks:' + JSON.stringify(tracks));
              return;
            }
            post('download:' + src);
          };
          var btn = null;
          function wanted() { return /^\/(stories|reels?|p|tv)\//.test(location.pathname) || isProfile(); }
          function ensure() {
            if (!document.body) return;
            if (!wanted()) { if (btn) btn.style.display = 'none'; return; }
            if (!btn) {
              btn = document.createElement('button');
              btn.type = 'button';
              btn.id = 'cg-save';
              btn.setAttribute('aria-label', 'Save photo or video');
              btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>';
              btn.style.cssText = 'position:fixed;right:12px;top:45%;z-index:2147483647;width:44px;height:44px;border:0;border-radius:50%;' +
                'display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;' +
                'background:linear-gradient(135deg,#6a3df0,#d9327e 55%,#f7943a);box-shadow:0 2px 8px rgba(0,0,0,.35);opacity:.9;';
              btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); window.__cgDownload(); }, true);
            }
            if (!btn.isConnected) document.body.appendChild(btn);
            btn.style.display = 'flex';
          }
          setInterval(ensure, 700);
        })();
    """.trimIndent()
}
