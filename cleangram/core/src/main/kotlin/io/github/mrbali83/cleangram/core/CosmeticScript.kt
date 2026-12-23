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
              function check(n) {
                if (n.childElementCount > 1) return;
                var t = (n.textContent || '').trim();
                if (t.length > 40 || labels.indexOf(t) < 0) return;
                hide(n.closest('article') || n.closest('[role="presentation"]'));
              }
              function checkLink(a) { hide(a.closest('[role="dialog"], section, div') || a); }
              var BANNER = 'a[href*="play.google.com"], a[href*="apps.apple.com"], a[href*="/download/"], a[href^="intent:"], a[href^="instagram:"]';
              var PROMPTS = ['use the app', 'open app', 'open the app', 'get the app', 'open instagram', 'use app', 'switch to the app'];
              // "Use the app" buttons and sheets: hides the prompt only, never the feed.
              function checkPrompt(el) {
                var t = (el.textContent || '').trim().toLowerCase();
                if (t.length > 24 || PROMPTS.indexOf(t) < 0) return;
                var dlg = el.closest('[role="dialog"]');
                if (dlg && (dlg.textContent || '').length < 300) hide(dlg); else hide(el);
              }
              // Scans only the given subtree, so new posts cost little while scrolling.
              function scan(root) {
                if (labels.length) {
                  if (root.matches && root.matches('span, a')) check(root);
                  var nodes = root.querySelectorAll('span, a');
                  for (var i = 0; i < nodes.length; i++) check(nodes[i]);
                }
                if (hideBanners) {
                  if (root.matches && root.matches(BANNER)) checkLink(root);
                  var links = root.querySelectorAll(BANNER);
                  for (var j = 0; j < links.length; j++) checkLink(links[j]);
                  if (root.matches && root.matches('a, button, [role="button"]')) checkPrompt(root);
                  var btns = root.querySelectorAll('a, button, [role="button"]');
                  for (var m = 0; m < btns.length; m++) checkPrompt(btns[m]);
                }
              }
              function start() {
                scan(document);
                var queue = [], pending = false;
                function flush() {
                  pending = false;
                  var batch = queue; queue = [];
                  for (var i = 0; i < batch.length; i++) if (batch[i].isConnected) scan(batch[i]);
                }
                new MutationObserver(function (records) {
                  for (var r = 0; r < records.length; r++) {
                    var added = records[r].addedNodes;
                    for (var k = 0; k < added.length; k++) {
                      var n = added[k];
                      if (n.nodeType === 1) queue.push(n);
                      else if (n.nodeType === 3 && n.parentElement) queue.push(n.parentElement);
                    }
                  }
                  if (queue.length > 2000) { queue = [document]; }
                  if (!pending && queue.length) { pending = true; setTimeout(flush, 150); }
                }).observe(document.documentElement, { childList: true, subtree: true, characterData: false });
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
