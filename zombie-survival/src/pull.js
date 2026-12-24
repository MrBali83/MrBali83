// Pull a panel down to close it, with the same feel as in DriverBro: it follows the finger, and a long pull or a quick flick closes it.
export function pullDown(sheet, close) { // the panel scrolls itself, so a pull only counts from its top
  let y0 = null, x0 = 0, dy = 0, t0 = 0;
  const move = e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (dy === 0 && (d < 6 || Math.abs(e.touches[0].clientX - x0) > d)) { if (d < -6) y0 = null; return; } dy = Math.max(1, d); if (e.cancelable) e.preventDefault(); sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; };
  const end = e => { const el = e.currentTarget; el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); if (y0 === null) return; const fast = dy > 40 && dy / (performance.now() - t0) > .5, off = e.type === 'touchcancel'; sheet.style.transition = sheet.style.transform = ''; if (!off && (dy > 110 || fast)) close(); y0 = null; dy = 0; };
  sheet.addEventListener('touchstart', e => {
    const el = e.target; if (e.touches.length > 1) { if (dy === 0) y0 = null; return; } const list = el.closest && el.closest('[data-list]'); y0 = sheet.scrollTop <= 0 && !(list && list.scrollTop > 0) && el.id !== 'diagTx' && el.type !== 'range' ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; t0 = performance.now();
    el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); // on the touched element itself: the list is redrawn while it is held
  }, { passive: true });
}
