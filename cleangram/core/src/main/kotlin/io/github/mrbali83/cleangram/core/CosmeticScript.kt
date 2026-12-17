package io.github.mrbali83.cleangram.core

/**
 * Builds the JavaScript that hides ads on instagram.com, like the
 * "element hiding" rules of a browser ad blocker. It only hides
 * elements that are already on the page; it sends nothing anywhere.
 */
object CosmeticScript {

    fun build(settings: CleanSettings): String {
        val labels = buildList {
            if (settings.hideSponsored) addAll(FilterLists.sponsoredLabels)
            if (settings.hideSuggested) addAll(FilterLists.suggestedLabels)
        }
        if (labels.isEmpty() && !settings.hideAppBanners) return ""
        val labelArray = labels.joinToString(",", "[", "]") { jsString(it) }
        return """
            (function () {
              if (window.__cleangram) return;
              window.__cleangram = true;
              var labels = $labelArray;
              var hideBanners = ${settings.hideAppBanners};
              function hide(el) { if (el && el.style.display !== 'none') { el.style.setProperty('display', 'none', 'important'); window.__cleangramHidden = (window.__cleangramHidden || 0) + 1; } }
              function scan(root) {
                if (labels.length) {
                  var nodes = root.querySelectorAll('span, a');
                  for (var i = 0; i < nodes.length; i++) {
                    var n = nodes[i];
                    if (n.childElementCount > 1) continue;
                    var t = (n.textContent || '').trim();
                    if (t.length > 40 || labels.indexOf(t) < 0) continue;
                    hide(n.closest('article') || n.closest('[role="presentation"]'));
                  }
                }
                if (hideBanners) {
                  var links = root.querySelectorAll('a[href*="play.google.com"], a[href*="apps.apple.com"], a[href*="/download/"]');
                  for (var j = 0; j < links.length; j++) {
                    var box = links[j].closest('[role="dialog"], section, div');
                    hide(box || links[j]);
                  }
                }
              }
              function start() {
                scan(document);
                var pending = false;
                new MutationObserver(function () {
                  if (pending) return;
                  pending = true;
                  setTimeout(function () { pending = false; scan(document); }, 250);
                })
                  .observe(document.documentElement, { childList: true, subtree: true });
              }
              if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
            })();
        """.trimIndent()
    }

    /** Quotes a value as a safe JavaScript string literal. */
    internal fun jsString(value: String): String = buildString {
        append('"')
        for (c in value) {
            when {
                c == '"' -> append("\\\"")
                c == '\\' -> append("\\\\")
                c == '<' -> append("\\u003c")
                c.code < 0x20 || c.code > 0x7e -> append("\\u%04x".format(c.code))
                else -> append(c)
            }
        }
        append('"')
    }
}
