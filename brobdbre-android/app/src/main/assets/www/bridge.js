// Android app bridge: provides navigator.bluetooth, navigator.serial and navigator.share
// on top of the native NB object, since Android WebView has none of them.
(function () {
  if (!window.NB) return;
  const cbs = {}; let seq = 0;
  const call = (fn, ...a) => new Promise((ok, no) => {
    const id = ++seq; cbs[id] = [ok, no]; NB[fn](id, ...a);
  });
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const bytes = d => d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);
  const err = (name, msg) => { const e = new Error(msg); e.name = name; return e; };

  const nb = window.__nb = {
    cb(id, ok, data) {
      const c = cbs[id]; if (!c) return; delete cbs[id];
      if (ok) c[0](data); else { const i = String(data).indexOf(':'); c[1](err(String(data).slice(0, i), String(data).slice(i + 1))); }
    },
    chars: {}, dev: null, port: null,
    ble(key, data) { const c = nb.chars[key]; if (c && c.oncharacteristicvaluechanged) { const u = unb64(data); c.oncharacteristicvaluechanged({target: {value: new DataView(u.buffer)}}); } },
    bleLost() { const d = nb.dev; if (d) { d.gatt.connected = false; d.ongattserverdisconnected && d.ongattserverdisconnected(); } },
    ser(data) { nb.port && nb.port._rx(unb64(data)); },
    serEnd() { nb.port && nb.port._end(); }
  };

  // ---- BLE ----
  navigator.bluetooth = {
    async requestDevice() {
      const r = JSON.parse(await call('bleRequest'));
      const dev = nb.dev = {id: r.id, name: r.name, ongattserverdisconnected: null};
      const gatt = dev.gatt = {
        connected: false, device: dev,
        async connect() {
          const svcs = JSON.parse(await call('bleConnect', dev.id));
          gatt.connected = true; nb.chars = {};
          const list = svcs.map(s => ({
            uuid: s.uuid,
            async getCharacteristics() {
              return s.chars.map(c => {
                const key = s.uuid + '/' + c.uuid, p = c.props;
                const ch = {
                  uuid: c.uuid, oncharacteristicvaluechanged: null,
                  properties: {notify: !!(p & 16), indicate: !!(p & 32), write: !!(p & 8), writeWithoutResponse: !!(p & 4), read: !!(p & 2)},
                  startNotifications: () => call('bleNotify', s.uuid, c.uuid).then(() => ch),
                  writeValue: d => call('bleWrite', s.uuid, c.uuid, b64(bytes(d)), true),
                  writeValueWithResponse: d => call('bleWrite', s.uuid, c.uuid, b64(bytes(d)), true),
                  writeValueWithoutResponse: d => call('bleWrite', s.uuid, c.uuid, b64(bytes(d)), false)
                };
                nb.chars[key] = ch;
                return ch;
              });
            }
          }));
          return {device: dev, connected: true, getPrimaryServices: async () => list};
        },
        disconnect() { gatt.connected = false; NB.bleClose(); }
      };
      return dev;
    }
  };

  // ---- Classic Bluetooth (SPP) as Web Serial ----
  navigator.serial = {
    async requestPort() {
      const addr = await call('serRequest');
      let rc = null;
      const port = {
        readable: null, writable: null,
        async open() {
          await call('serOpen', addr);
          nb.port = port;
          port.readable = new ReadableStream({start(c) { rc = c; }, cancel() { NB.serClose(); }});
          port.writable = new WritableStream({write: d => call('serWrite', b64(bytes(d)))});
        },
        async close() { NB.serClose(); nb.port = null; },
        _rx(u) { try { rc && rc.enqueue(u); } catch (e) {} },
        _end() { try { rc && rc.close(); } catch (e) {} }
      };
      return port;
    }
  };

  // ---- Share ----
  navigator.canShare = d => !!d;
  navigator.share = async d => {
    if (d.files && d.files.length) {
      const f = d.files[0], u = new Uint8Array(await f.arrayBuffer());
      return call('shareFile', b64(u), f.name, f.type || 'application/octet-stream', d.title || '');
    }
    return call('shareText', [d.text, d.url].filter(Boolean).join('\n'), d.title || '');
  };
})();
