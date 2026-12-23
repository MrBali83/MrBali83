package io.github.mrbali83.cleangram.core

/**
 * Adds a small CleanGram button (shield + blocked count) next to the feed
 * title ("For you" / "Following"). Tapping it asks the app to open its
 * menu through a message channel that only accepts instagram.com.
 *
 * Messages sent to the app: "menu", "anchor:1" (button shown in the page
 * header), "anchor:0" (no header on this page, app shows its own bar).
 */
object HeaderPillScript {

    /** Name of the JavaScript object the app registers. */
    const val CHANNEL = "CleanGram"

    val titles = listOf(
        "For you", "Following", "Für dich", "Folge ich", "Neked", "Követett",
        "Za tebe", "Pratim", "Pour vous", "Abonnements", "Para ti", "Siguiendo",
    )

    fun build(): String {
        val titleArray = titles.joinToString(",", "[", "]") { CosmeticScript.jsString(it) }
        return """
            (function () {
              if (window.__cgPill) return;
              window.__cgPill = true;
              var titles = $titleArray;
              var count = 0, anchored = null, host = null;
              function post(m) { try { $CHANNEL.postMessage(m); } catch (e) {} }
              function setAnchored(v) { if (anchored !== v) { anchored = v; post(v ? 'anchor:1' : 'anchor:0'); } }
              function render(p) { p.lastChild.textContent = String(count); }
              window.__cgCount = function (n) { count = n; var p = document.getElementById('cg-pill'); if (p) render(p); };
              function makePill() {
                var p = document.createElement('button');
                p.id = 'cg-pill';
                p.type = 'button';
                p.setAttribute('aria-label', 'CleanGram menu');
                p.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg><span></span>';
                p.style.cssText = 'display:inline-flex;align-items:center;gap:5px;margin-left:12px;padding:5px 11px;border:0;border-radius:999px;' +
                  'font:600 13px/1.2 system-ui,-apple-system,sans-serif;color:#fff;cursor:pointer;flex:0 0 auto;z-index:2;' +
                  'background:linear-gradient(135deg,#6a3df0,#d9327e 55%,#f7943a);box-shadow:0 1px 4px rgba(0,0,0,.25);';
                p.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); post('menu'); }, true);
                render(p);
                return p;
              }
              function findTitle() {
                var nodes = document.querySelectorAll('span, h1, h2');
                for (var i = 0; i < nodes.length; i++) {
                  var n = nodes[i];
                  if (n.childElementCount > 0) continue;
                  if (titles.indexOf((n.textContent || '').trim()) < 0) continue;
                  var r = n.getBoundingClientRect();
                  if (r.width > 0 && r.top > -200 && r.top < 140) return n;
                }
                return null;
              }
              function place() {
                var p = document.getElementById('cg-pill');
                if (p && p.isConnected && host && host.isConnected) { setAnchored(true); return; }
                var t = findTitle();
                if (!t) { if (p) p.remove(); host = null; setAnchored(false); return; }
                host = t.closest('[role="button"], a, button') || t;
                if (!p) p = makePill();
                host.parentNode.insertBefore(p, host.nextSibling);
                var hr = host.getBoundingClientRect(), pr = p.getBoundingClientRect();
                if (pr.top >= hr.bottom - 2) {
                  // Parent is not a row: float the button beside the title instead.
                  var parent = host.parentNode;
                  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
                  var br = parent.getBoundingClientRect();
                  p.style.position = 'absolute';
                  p.style.margin = '0';
                  p.style.left = (hr.right - br.left + 12) + 'px';
                  p.style.top = (hr.top - br.top + (hr.height - pr.height) / 2) + 'px';
                }
                setAnchored(true);
              }
              var pending = false;
              function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; place(); }, 300); }
              function start() {
                place();
                new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
              }
              if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
            })();
        """.trimIndent()
    }
}

/** Everything injected into instagram.com, in one script. */
object PageScripts {
    fun build(settings: CleanSettings): String =
        listOf(
            if (settings.ghostMode) GhostScript.build() else "",
            CosmeticScript.build(settings),
            InterfaceScript.build(settings),
            HeaderPillScript.build(),
            MediaSave.build(),
        )
            .filter { it.isNotEmpty() }
            .joinToString("\n")
}
