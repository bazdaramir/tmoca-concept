import * as THREE from 'three';
import { ART } from './art.js';
import { buildGallery, uniforms as U, FY, RP, RO, RI, EYE, TH1, STEP, BOTTOM, POOL_Y, POOL_R, TAU, DEG } from './gallery.js';
import { sound } from './sound.js';

const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger; gsap.registerPlugin(ScrollTrigger);
const $ = s => document.querySelector(s), root = document.documentElement;
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const N = ART.length;
// فنر میرا با سرعت اولیه‌ی صفر، به‌صورت تابع easing
const spring = (z = 0.8, w = 9) => { const d = w * Math.sqrt(1 - z * z); const f = t => 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t)); const e = f(1); return t => t <= 0 ? 0 : t >= 1 ? 1 : f(t) + (1 - e) * t * t * t; };
const SPRING = spring(0.96, 9.5);

/* ---------- رندرر ---------- */
const stage = $('#stage'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { root.classList.add('no-gl'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const G = buildGallery(), camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60); camera.rotation.order = 'YXZ';
let vw = 0, vh = 0;
function resize() {
  vw = stage.clientWidth; vh = stage.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh; camera.fov = camera.aspect < 1 ? 55 : 50; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage); resize();

/* ---------- مسیر دوربین ---------- */
const pts = [];
for (let d = 2; d <= 410; d += 12) { const t = d * DEG; pts.push(new THREE.Vector3(Math.cos(t) * RP, FY(t), Math.sin(t) * RP)); }
for (const [d, r] of [[422, 5.6], [434, 4.85], [443, 4.1], [450, 3.55]]) pts.push(new THREE.Vector3(Math.cos(d * DEG) * r, FY(d * DEG), Math.sin(d * DEG) * r));
const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); path.arcLengthDivisions = 1200; const LEN = path.getLength();
const uTheta = th => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; thetaAt(m) < th ? a = m : b = m; } return a; };
const tmp = new THREE.Vector3();
function thetaAt(u) { path.getPointAt(clamp(u), tmp); let t = Math.atan2(tmp.z, tmp.x); if (t < 0) t += TAU; return u > 0.6 && t < 2.2 ? t + TAU : t; }
function monotone(xs, ys) { // درون‌یابی یکنوا (Fritsch–Carlson): سرعت هرگز معکوس نمی‌شود
  const n = xs.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = 0; m[n - 1] = 0; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => { x = clamp(x, xs[0], xs[n - 1]); let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t; return ys[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + ys[i + 1] * (3 * t2 - 2 * t3) + h * m[i + 1] * (t3 - t2); };
}
const AHEAD = 40 * DEG, uLast = uTheta(TH1 + STEP * (N - 1) - AHEAD);
const P2U = monotone([0, 0.76, 0.88, 1], [0, uLast, 0.965, 1]);
const gazeX = th => (th + AHEAD - TH1) / STEP;               // جای نگاه بر حسب شماره‌ی تابلو
const pOf = i => { let a = 0, b = 0.79; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; gazeX(thetaAt(P2U(m))) < i ? a = m : b = m; } return a; };
const P_ART = ART.map((_, i) => i === 0 ? 0.012 : pOf(i));

const ang = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const pose = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, x: 0, dist: 0 };
function aim(from, x, y, z) { const dx = x - from.x, dy = y - from.y, dz = z - from.z; return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; }
function pathPose(p) {
  const u = P2U(p), th = thetaAt(u); path.getPointAt(u, pose.pos); pose.pos.y += EYE; pose.dist = u * LEN;
  const x = gazeX(th); pose.x = clamp(x, 0, N - 1);
  // نگاه با سرعت تقریبا ثابت روی دیوار سر می‌خورد؛ نزدیک هر تابلو فقط کمی آرام می‌شود
  const k = 0.22, gx = x - k * Math.sin(TAU * x) / TAU, tg = TH1 + STEP * gx;
  let [yaw, pitch] = aim(pose.pos, Math.cos(tg) * RO, FY(tg) + 1.62, Math.sin(tg) * RO);
  const w = smooth(0.762, 0.94, p);
  if (w > 0) { const [y2, p2] = aim(pose.pos, 0, POOL_Y, 0); let t = ang(yaw, y2); if (t > 0) t -= TAU; yaw += t * w;   // همیشه از سمت جلو می‌چرخد، نه از پشت سر
    pitch = lerp(pitch, Math.max(p2, -0.5), w); pitch = lerp(pitch, 61 * DEG, smooth(0.88, 1, p)); }
  // در شروع، تابلو کنار می‌رود تا جای نام موزه باز باشد
  const h0 = 1 - smooth(0, 0.16, p); if (camera.aspect > 1) yaw -= 0.27 * h0; else pitch -= 0.1 * h0;
  pose.yaw = yaw; pose.pitch = pitch;
}

/* ---------- وضعیت ---------- */
const S = { p: 0, intro: 0, focus: 0, i: -1, hot: -1 };
/* ---------- بافت‌ها: نزدیک‌ترین اول، با پیشرفت واقعی ---------- */
const loadEl = $('#load'), loadN = $('#load b'); const bytes = ART.map(() => [0, 1]); const queue = ART.map((_, i) => i);
function showLoad() { const k = bytes.reduce((a, [g, t]) => a + clamp(g / t), 0) / N; loadN.textContent = fa(Math.round(k * 100)) + '٪'; if (k >= 1) loadEl.classList.add('done'); }
async function loadArt(i) {
  for (let n = 0; n < 3; n++) try {
    const r = await fetch('art/' + ART[i].file); if (!r.ok) throw new Error(r.status);
    const total = +r.headers.get('content-length') || 270000, rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; bytes[i] = [Math.min(got, total * 0.98), total]; showLoad(); }
    const img = new Image(); img.src = URL.createObjectURL(new Blob(parts, { type: 'image/webp' })); await img.decode();
    const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; renderer.initTexture(t);
    const P = G.pictures[i]; P.tex = t; P.pic.map = t; P.pic.needsUpdate = true; bytes[i] = [1, 1]; showLoad(); return;
  } catch (e) { await new Promise(r => setTimeout(r, 700 * (n + 1))); }
  bytes[i] = [1, 1]; showLoad(); console.warn('art failed', ART[i].file);
}
const nearest = () => { const x = pose.x; queue.sort((a, b) => Math.abs(a - x) - Math.abs(b - x)); return queue.shift(); };
const ready = [0, 1].map(async () => { while (queue.length) await loadArt(nearest()); });
document.fonts.load('700 40px Vazirmatn', 'موزه').catch(() => {}).then(() => G.pictures.forEach((P, i) => {
  const c = document.createElement('canvas'); c.width = 480; c.height = 304; const x = c.getContext('2d'); x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, 480, 304); x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#1d1b18';
  let s = 40; do { x.font = `700 ${s}px Vazirmatn, sans-serif`; s -= 2; } while (x.measureText(ART[i].title).width > 420); x.fillText(ART[i].title, 450, 84);
  x.font = '400 27px Vazirmatn, sans-serif'; x.fillText(ART[i].by, 450, 140); x.fillStyle = '#5b564d'; x.fillText(ART[i].date, 450, 186); x.font = '400 19px Vazirmatn, sans-serif'; x.fillText('مالکیت عمومی', 450, 262);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; P.label.map = t; P.label.needsUpdate = true;
  const k = document.createElement('canvas'); k.width = k.height = 256; const y = k.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, 256, 256); y.fillStyle = '#fff'; y.textAlign = 'center'; y.font = '800 230px Vazirmatn, sans-serif'; y.fillText(fa(i + 1), 128, 206); P.num.alphaMap = new THREE.CanvasTexture(k); P.num.map = null; P.num.userData.on = true; P.num.needsUpdate = true;
}));

/* ---------- اسکرول ---------- */
const walk = $('#walk');
const track = ScrollTrigger.create({ trigger: walk, start: 'top top', end: 'bottom bottom' });
// دوربین با فنر میرای بحرانی دنبال اسکرول می‌آید: سرعت همیشه پیوسته است، پس تک‌های چرخ موس و انگشت حس نمی‌شوند.
// حل دقیق معادله است و به نرخ فریم وابسته نیست.
const GLIDE = 5.2; let vel = 0;
function follow(dt) {
  const to = track.progress; if (reduced.matches) { S.p = to; vel = 0; return; }
  const x = S.p - to, c = vel + GLIDE * x, e = Math.exp(-GLIDE * dt); S.p = clamp(to + (x + c * dt) * e); vel = (vel - GLIDE * c * dt) * e;
  if (Math.abs(S.p - to) < 1e-5 && Math.abs(vel) < 1e-4) { S.p = to; vel = 0; }
}
const scrollOf = p => { const r = walk.offsetTop, h = walk.offsetHeight - innerHeight; return r + h * p; };
let visible = true; new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(walk);
const site = $('#site'), paper = () => root.classList.toggle('on-paper', site.getBoundingClientRect().top < innerHeight * 0.55); addEventListener('scroll', paper, { passive: true }); addEventListener('resize', paper); paper();

/* ---------- نمای نزدیک ---------- */
const panel = $('#panel'), fq = new THREE.Quaternion(), fpos = new THREE.Vector3(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
function focusPose(i) {
  const P = G.pictures[i], tv = Math.tan(camera.fov * DEG / 2), a = camera.aspect; let vH, sx = 0, sy = 0;
  if (a < 1) { vH = Math.max(P.W / 0.8 / a, P.H / 0.6); sy = -vH * 0.115; } else { vH = Math.max(P.H / 0.76, P.W / (a * 0.56)); sx = vH * a * 0.15; }
  const d = Math.min(vH / 2 / tv, RO - RI + 0.35); fpos.set(sx, sy, d); P.g.localToWorld(fpos);
  e1.set(0, P.g.rotation.y, 0); fq.setFromEuler(e1);
}
function fillPanel(i) { const a = ART[i]; $('#p-n').textContent = `${fa(i + 1)} از ${fa(N)}`; $('#p-t').textContent = a.title; $('#p-m').textContent = `${a.by}، ${a.date}`; $('#p-d').textContent = a.text; $('#p-c').textContent = a.credit; }
let lastFocus = null;
const veil = { v: 0 }, blink = fn => gsap.timeline().to(veil, { v: 1, duration: 0.22, ease: 'expo.out' }).add(fn).to(veil, { v: 0, duration: 0.45, ease: 'expo.out' }, '+=0.05');
function open(i) {
  if (S.i >= 0) return; S.i = i; fillPanel(i); lastFocus = document.activeElement; root.classList.add('focused'); panel.inert = false; panel.classList.add('in'); sound.click();
  gsap.killTweensOf(S, 'focus'); if (reduced.matches) blink(() => { S.focus = 1; }); else gsap.to(S, { focus: 1, duration: 1.5, ease: SPRING });
  $('#back').focus({ preventScroll: true });
}
function close() {
  if (S.i < 0) return; panel.classList.remove('in'); panel.inert = true; root.classList.remove('focused'); gsap.killTweensOf(S, 'focus');
  const end = () => { S.focus = 0; S.i = -1; };
  if (reduced.matches) blink(end); else gsap.to(S, { focus: 0, duration: 1.25, ease: SPRING, onComplete: end });
  lastFocus?.focus?.({ preventScroll: true });
}
const locked = () => S.i >= 0;
for (const t of ['wheel', 'touchmove']) addEventListener(t, e => { if (locked() || menuOpen()) { if (!e.target.closest?.('#menu')) e.preventDefault(); } }, { passive: false });

/* ---------- لمس ---------- */
const ray = new THREE.Raycaster(), hits = G.pictures.map(P => P.hit); hits.forEach(h => { h.material.visible = true; h.material.transparent = true; h.material.opacity = 0; h.material.depthWrite = false; h.material.colorWrite = false; });
const ndc = (x, y) => new THREE.Vector2(x / vw * 2 - 1, 1 - y / vh * 2);
function pick(x, y) { ray.setFromCamera(ndc(x, y), camera); ray.far = 9; const h = ray.intersectObjects(hits)[0]; return h && G.pictures[h.object.userData.i].lvl > 0.05 ? h.object.userData.i : -1; }
function ripple(x, y) {
  const r = document.createElement('i'); r.className = 'ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; $('#fx').append(r); r.addEventListener('animationend', () => r.remove());
  if (S.p > 0.76) { ray.setFromCamera(ndc(x, y), camera); const o = ray.ray, t = (POOL_Y - o.origin.y) / o.direction.y; if (t > 0) { const q = o.at(t, new THREE.Vector3()); if (Math.hypot(q.x, q.z) < POOL_R) U.uTap.value.set(q.x, q.z, U.uTime.value, 0); } }
}
walk.addEventListener('pointerdown', e => { ripple(e.clientX, e.clientY); if (S.i < 0) S.hot = pick(e.clientX, e.clientY); });
walk.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !locked()) { S.hot = pick(e.clientX, e.clientY); walk.style.cursor = S.hot >= 0 ? 'pointer' : ''; } });
for (const t of ['pointercancel', 'pointerleave']) walk.addEventListener(t, () => { S.hot = -1; });
walk.addEventListener('click', e => {
  if (S.i >= 0) return close();
  const i = pick(e.clientX, e.clientY); if (i >= 0) open(i); if (e.pointerType !== 'mouse') S.hot = -1;
});
$('#back').addEventListener('click', close);

/* ---------- دکمه‌ها ---------- */
const menuOpen = () => root.classList.contains('menu-open');
$('#sound').addEventListener('click', e => { const on = sound.toggle(), b = e.currentTarget; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'خاموش کردن صدا' : 'روشن کردن صدا'); });
function jump(p, then) { if (S.i >= 0) close(); blink(() => { scrollTo(0, scrollOf(p)); ScrollTrigger.update(); S.p = track.progress; vel = 0; then?.(); }); }
function restart() { jump(0, () => { gsap.fromTo(S, { intro: 0 }, { intro: 1, duration: 2, ease: 'expo.out', delay: 0.3 }); }); }
$('#restart').addEventListener('click', restart); document.querySelectorAll('[data-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); restart(); }));
document.querySelectorAll('[data-art]').forEach(b => b.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const i = +b.dataset.art; jump(P_ART[i], () => gsap.delayedCall(0.5, () => { if (S.i < 0) open(i); })); }));

const hud = $('#hud'); hud.addEventListener('click', () => { if (+hud.dataset.i >= 0) open(+hud.dataset.i); });
const want = new URLSearchParams(location.search).get('art'); if (want !== null && ART[+want]) loadedFirst(() => document.querySelector(`[data-art="${+want}"]`)?.click());
function loadedFirst(f) { setTimeout(f, 900); }
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !menuOpen()) close();
  if (locked() && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
});
/* ---------- حلقه ---------- */
// چراغ هر تابلو تابع خالص جای نگاه است؛ برای همین اسکرول به عقب دقیقا همان را برعکس پخش می‌کند
const flick = t => t <= 0 ? 0 : t >= 1 ? 1 : t < 0.22 ? 0.75 * t / 0.22 : t < 0.42 ? 0.75 - 0.5 * (t - 0.22) / 0.2 : 0.25 + 0.75 * smooth(0.42, 1, t);
function level(i, x, p) { if (i === 0 && x < 0.001) return flick((S.intro - 0.25) / 0.5); const d = i - x; return d > 0 ? flick((0.95 - d) / 0.12) : 1 - smooth(1.0, 1.5, -d); }
const hero = $('#hero'), line = $('#progress i'), fadeEl = $('#fade'); let hudOn = -2; const lit = ART.map(() => false), warm = new THREE.Color('#fff1dc'), q0 = new THREE.Quaternion();
function frame(time, dtms) {
  const dt = Math.min(dtms, 100) / 1000, s = S; follow(dt); const p = s.p; if (!reduced.matches) U.uTime.value += dt; else U.uTime.value = 3;
  if (!visible) return;
  // دوربین
  pathPose(p); camera.position.copy(pose.pos); e1.set(pose.pitch, pose.yaw, 0); camera.quaternion.setFromEuler(e1);
  const fi = S.i; if (s.focus > 0 && fi >= 0) { focusPose(fi); q0.copy(camera.quaternion); camera.position.lerp(fpos, s.focus); camera.quaternion.slerpQuaternions(q0, fq, s.focus); }
  camera.updateMatrixWorld();
  // چراغ‌ها
  const x = pose.x, dim = 1 - smooth(0.8, 0.9, p) * 0.8;
  G.pictures.forEach((P, i) => {
    const l = level(i, x, p) * (i === fi ? 1 : 1 - 0.55 * clamp(s.focus)); P.lvl = l; if ((l > 0.5) !== lit[i]) { lit[i] = l > 0.5; if (lit[i]) sound.click(); }
    const fin = i < N - 1 ? smooth(0.8, 0.9, p) * 0.8 : 0; P.hover += ((S.hot === i ? 1 : 0) - P.hover) * (1 - Math.exp(-dt * 22)); const vis = Math.max(l, fin), b = (0.03 + vis * 0.91) * (1 + P.hover * 0.16);
    P.pic.color.setScalar(P.tex ? b : 0); if (!P.tex) P.pic.color.copy(P.avg).multiplyScalar(b * 0.5);
    P.matte.color.copy(warm).multiplyScalar(0.02 + vis * 0.76 + P.hover * 0.08); P.core.color.setScalar(0.02 + vis * 0.97); P.num.opacity = P.num.userData.on ? 0.86 : 0; P.label.color.copy(warm).multiplyScalar(0.006 + l * 0.62);
    P.halo.material.uniforms.l.value = l; P.halo.material.uniforms.f.value = fin; P.halo.material.uniforms.h.value = P.hover; P.beam.material.uniforms.l.value = vis * (1 - 0.75 * clamp(s.focus)); P.beam.visible = vis > 0.003; P.bulb.material.color.setRGB(1.0 * l, 0.86 * l, 0.62 * l);
  });
  for (let k = 0; k < 3; k++) { // تابلویی از خانواده‌ی k که به نگاه نزدیک‌تر است
    let b = -1; for (let i = k; i < N; i += 3) if (b < 0 || Math.abs(i - x) < Math.abs(b - x)) b = i; const P = G.pictures[b], sp = G.spots[k];
    sp.position.copy(P.lampW); sp.target.position.copy(P.tgtW); sp.intensity = 19 * P.lvl * dim; U.uPic.value[k] = P.tex || G.black; U.uInfo.value[k].set(P.th, P.g.position.y, P.w / 2, P.h / 2); U.uLvl.value.setComponent(k, P.lvl * dim);
  }
  // آتریوم
  U.uAtr.value = smooth(0.68, 0.86, p); G.scene.fog.near = lerp(9, 16, U.uAtr.value); G.scene.fog.far = lerp(24, 60, U.uAtr.value); G.water.visible = G.shaft.visible = U.uAtr.value > 0; sound.water(smooth(0.6, 0.85, p) * (visible ? 1 : 0));
  // نوشته‌ها، خط پیشرفت، پرده
  const h = s.focus > 0.01 || S.i >= 0 || p < 0.035 || p > 0.785 ? -1 : Math.round(x); if (h !== hudOn) { hudOn = h; hud.classList.toggle('in', h >= 0); hud.tabIndex = h >= 0 ? 0 : -1; hud.dataset.i = h; if (h >= 0) { hud.querySelector('b').textContent = ART[h].title; hud.querySelector('span').textContent = ART[h].by; } }
  const ho = s.intro * (1 - smooth(0.004, 0.04, p)) * (1 - clamp(s.focus)); hero.style.opacity = ho; hero.style.transform = `translateY(${(-p * 900).toFixed(1)}px)`; hero.inert = ho < 0.4;
  line.style.transform = `scaleY(${p.toFixed(4)})`; fadeEl.style.opacity = veil.v;
  renderer.render(G.scene, camera);
}
gsap.ticker.lagSmoothing(0); gsap.ticker.add(frame);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
gsap.to(S, { intro: 1, duration: 2.4, ease: 'expo.out', delay: 0.5 });
window.__museum = { S, pose, pathPose, camera, G, P_ART, renderer, scrollOf, open, close, ready: Promise.all([...ready, G.surfaces]) };
