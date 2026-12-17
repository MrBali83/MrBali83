package io.github.mrbali83.cleangram.core

/**
 * Ghost mode: stops the page from telling Instagram that *you* viewed a
 * story. It only withholds this device's own "seen" requests; it reads
 * nothing extra and touches no login or security checks.
 *
 * Limitation: DM read receipts and typing indicators travel over
 * Instagram's live connection in a format that can't be filtered safely,
 * so they are not covered (Instagram's own privacy settings can turn
 * those off).
 */
object GhostScript {

    /** Matches story-seen requests by URL, GraphQL operation name or body. */
    const val SEEN_PATTERN = """(stor(y|ies)|reel)[a-z0-9_]{0,40}seen|reels?/seen|media/seen"""

    fun build(): String = """
        (function () {
          if (window.__cgGhost) return;
          window.__cgGhost = true;
          var seen = new RegExp(${CosmeticScript.jsString(SEEN_PATTERN)}, 'i');
          function note() { try { ${HeaderPillScript.CHANNEL}.postMessage('ghost'); } catch (e) {} }
          function text(v) {
            if (!v) return '';
            if (typeof v === 'string') return v;
            if (v instanceof URLSearchParams) return v.toString();
            if (typeof FormData !== 'undefined' && v instanceof FormData) {
              var out = []; v.forEach(function (val, key) { out.push(key + '=' + val); }); return out.join('&');
            }
            return '';
          }
          function headerText(h) {
            if (!h) return '';
            try { return JSON.stringify(h instanceof Headers ? Array.from(h.entries()) : h); } catch (e) { return ''; }
          }
          // Only the URL and the GraphQL operation name are checked, never the
          // rest of the body, so unrelated requests can't match by accident.
          function opName(body, headers) {
            var m = /fb_api_req_friendly_name=([^&]+)/.exec(text(body));
            var h = /x-fb-friendly-name"?[:,]\s*"?([A-Za-z0-9_]+)/i.exec(headers);
            return (m ? decodeURIComponent(m[1]) : '') + ' ' + (h ? h[1] : '');
          }
          function isSeen(url, body, headers) {
            var u = String(url || '').split('?')[0];
            return seen.test(u + ' ' + opName(body, headers));
          }
          var okBody = '{"status":"ok"}';

          var realFetch = window.fetch;
          if (realFetch) {
            window.fetch = function (input, init) {
              var url = typeof input === 'string' ? input : (input && input.url);
              if (isSeen(url, init && init.body, headerText(init && init.headers))) {
                note();
                return Promise.resolve(new Response(okBody, { status: 200, headers: { 'Content-Type': 'application/json' } }));
              }
              return realFetch.apply(this, arguments);
            };
          }

          var XHR = XMLHttpRequest.prototype, open = XHR.open, send = XHR.send, setHeader = XHR.setRequestHeader;
          XHR.open = function (method, url) { this.__cgUrl = url; this.__cgHeaders = ''; return open.apply(this, arguments); };
          XHR.setRequestHeader = function (k, v) { this.__cgHeaders += '"' + k + '":"' + v + '",'; return setHeader.apply(this, arguments); };
          XHR.send = function (body) {
            if (!isSeen(this.__cgUrl, body, this.__cgHeaders || '')) return send.apply(this, arguments);
            note();
            var x = this;
            function fake(k, v) { try { Object.defineProperty(x, k, { configurable: true, get: function () { return v; } }); } catch (e) {} }
            fake('readyState', 4); fake('status', 200); fake('statusText', 'OK');
            fake('responseText', okBody); fake('response', x.responseType === 'json' ? { status: 'ok' } : okBody);
            setTimeout(function () {
              ['readystatechange', 'load', 'loadend'].forEach(function (t) {
                var ev = new Event(t);
                if (typeof x['on' + t] === 'function') x['on' + t](ev);
                x.dispatchEvent(ev);
              });
            }, 0);
          };
        })();
    """.trimIndent()
}
