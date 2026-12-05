// Android app bridge: saves downloads and keeps the service worker out (files are built into the app).
(function () {
  if (!window.NB) return;
  if (navigator.serviceWorker) {
    try { navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())); } catch (e) {}
    navigator.serviceWorker.register = () => Promise.reject(new Error('Not used in the Android app'));
  }
  const save = async (href, name) => {
    try {
      const b = await (await fetch(href)).blob();
      const r = new FileReader();
      r.onload = () => NB.save(String(r.result).split(',')[1] || '', name || 'download', b.type || 'application/octet-stream');
      r.readAsDataURL(b);
    } catch (e) { alert('Could not save file: ' + e.message); }
  };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download') && /^(blob|data):/.test(this.href)) { save(this.href, this.getAttribute('download')); return; }
    return click.apply(this, arguments);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[download]');
    if (a && /^(blob|data):/.test(a.href)) { e.preventDefault(); save(a.href, a.getAttribute('download')); }
  }, true);
})();
