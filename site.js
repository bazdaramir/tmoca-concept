// رفتار مشترک همه‌ی صفحه‌ها: فهرست، سردر، جست‌وجوی آثار، صافی رویدادها
(() => {
  const root = document.documentElement, $ = s => document.querySelector(s), btn = $('#menu-btn'), menu = $('#menu');
  const set = v => { root.classList.toggle('menu-open', v); btn.setAttribute('aria-expanded', v); btn.textContent = v ? 'بستن' : 'فهرست'; menu.inert = !v; };
  btn.addEventListener('click', () => set(!root.classList.contains('menu-open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { set(false); btn.focus(); } });
  const head = $('#head'), over = document.querySelector('.home #site') || document.querySelector('.wall + *');
  const tint = () => root.classList.toggle('head-paper', over && over.getBoundingClientRect().top < head.offsetHeight); addEventListener('scroll', tint, { passive: true }); addEventListener('resize', tint); tint();

  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]), norm = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/[\u200c\s‌]+/g, '').replace(/[\u064b-\u0652ٔ]/g, '').toLowerCase();
  const q = $('#q'); if (q) { const items = [...document.querySelectorAll('#index li')].map(l => [l, norm(l.textContent)]);
    q.addEventListener('input', () => { const v = norm(q.value); let n = 0; for (const [l, t] of items) { const ok = t.includes(v); l.hidden = !ok; n += ok; } $('#count').textContent = n ? fa(n) + ' اثر' : 'اثری با این نام در فهرست نیست.'; }); }
  const tabs = [...document.querySelectorAll('.tabs button')]; if (tabs.length) {
    const pick = f => { tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); document.querySelectorAll('#events li').forEach(l => { l.hidden = f && l.dataset.k !== f; }); };
    tabs.forEach(b => b.addEventListener('click', () => { pick(b.dataset.f); history.replaceState(null, '', b.dataset.f ? '#' + b.dataset.f : location.pathname); }));
    const h = decodeURIComponent(location.hash.slice(1)); if (tabs.some(b => b.dataset.f === h)) pick(h); }
  // کشیدن دیوار آثار با موس
  document.querySelectorAll('.hang').forEach(h => { let x = null, s = 0, moved = 0;
    h.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { x = e.clientX; s = h.scrollLeft; moved = 0; } });
    addEventListener('pointermove', e => { if (x === null) return; moved = Math.abs(e.clientX - x); if (moved > 4) h.scrollLeft = s - (e.clientX - x); });
    addEventListener('pointerup', () => { x = null; }); h.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true); h.addEventListener('dragstart', e => e.preventDefault()); });
})();
