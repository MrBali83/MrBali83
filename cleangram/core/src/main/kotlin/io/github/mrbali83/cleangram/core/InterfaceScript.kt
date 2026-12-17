package io.github.mrbali83.cleangram.core

/** Interface tweaks for instagram.com: compact layout, pinch zoom, hidden tabs. */
object InterfaceScript {

    const val COMPACT_ZOOM = 0.9
    val TEXT_ZOOM_RANGE = 80..140

    val SPEEDS = listOf(0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f)

    fun clampSpeed(value: Float): Float = SPEEDS.minByOrNull { kotlin.math.abs(it - value) } ?: 1f

    /** Next speed in the cycle used by the menu button. */
    fun nextSpeed(current: Float): Float {
        val i = SPEEDS.indexOf(clampSpeed(current))
        return SPEEDS[(i + 1) % SPEEDS.size]
    }

    fun clampTextZoom(value: Int): Int = value.coerceIn(TEXT_ZOOM_RANGE.first, TEXT_ZOOM_RANGE.last)

    /** CSS rules for the chosen options ("" when none). */
    fun css(settings: CleanSettings): String = buildList {
        if (settings.hideReelsTab) add("""a[href="/reels/"],a[href^="/reels/?"]{display:none!important}""")
        if (settings.hideExploreTab) add("""a[href="/explore/"]{display:none!important}""")
        if (settings.compactLayout) add("html{zoom:$COMPACT_ZOOM}")
    }.joinToString("")

    fun build(settings: CleanSettings): String {
        val css = css(settings)
        val speed = clampSpeed(settings.playbackSpeed)
        if (css.isEmpty() && !settings.pinchZoom && speed == 1f) return ""
        return """
            (function () {
              if (window.__cgUi) return;
              window.__cgUi = true;
              var css = ${CosmeticScript.jsString(css)};
              var zoom = ${settings.pinchZoom};
              window.__cgSpeed = $speed;
              function rate(v) { if (v && window.__cgSpeed && Math.abs(v.playbackRate - window.__cgSpeed) > 0.01) v.playbackRate = window.__cgSpeed; }
              window.__cgSetSpeed = function (s) { window.__cgSpeed = s; document.querySelectorAll('video').forEach(rate); };
              document.addEventListener('play', function (e) { if (e.target.tagName === 'VIDEO') rate(e.target); }, true);
              document.addEventListener('loadedmetadata', function (e) { if (e.target.tagName === 'VIDEO') rate(e.target); }, true);
              function apply() {
                if (css && !document.getElementById('cg-ui')) {
                  var st = document.createElement('style');
                  st.id = 'cg-ui';
                  st.textContent = css;
                  (document.head || document.documentElement).appendChild(st);
                }
                if (zoom) {
                  var m = document.querySelector('meta[name="viewport"]');
                  var want = 'width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes';
                  if (m && m.getAttribute('content') !== want) m.setAttribute('content', want);
                }
              }
              apply();
              document.addEventListener('DOMContentLoaded', apply);
              new MutationObserver(function () { apply(); })
                .observe(document.documentElement, { childList: true, subtree: false });
              setInterval(apply, 2000);
            })();
        """.trimIndent()
    }
}
