// همه‌ی صداها با Web Audio ساخته می‌شوند؛ هیچ فایل صوتی‌ای در کار نیست.
let ctx, master, hall, water, on = false;
const noise = (sec, fn) => {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (fn ? fn(i / d.length) : 1);
  return b;
};
function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  hall = ctx.createConvolver();
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3.4, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * t); d[i] = lp * Math.pow(1 - t, 3.6); } }
  hall.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.9; hall.connect(wet).connect(master);
  // آب
  const src = ctx.createBufferSource(); src.buffer = noise(4); src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.8;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 210; lfo.connect(lg).connect(bp.frequency); lfo.start();
  water = ctx.createGain(); water.gain.value = 0; src.connect(bp).connect(water); water.connect(master); water.connect(hall); src.start();
}
function hit(freq, q, dur, gain, type = 'bandpass', rev = 0.5) {
  if (!on) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), r = ctx.createGain();
  s.buffer = noise(dur, x => Math.pow(1 - x, 5)); f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = gain; r.gain.value = rev; s.connect(f).connect(g); g.connect(master); g.connect(r).connect(hall); s.start(t);
}
export const sound = {
  get on() { return on; },
  toggle() { if (!ctx) init(); on = !on; ctx.resume(); master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.12); return on; },
  step(k) { const v = 0.9 + Math.random() * 0.2; hit(150 * v, 0.9, 0.12, k % 2 ? 1.1 : 0.95, 'lowpass', 0.6); hit(1500 * v, 1.2, 0.035, 0.13, 'bandpass', 0.7); },
  click() { hit(2600, 2.5, 0.022, 0.9, 'bandpass', 0.35); hit(420, 3, 0.05, 0.5, 'bandpass', 0.35); },
  water(v) { if (ctx) water.gain.setTargetAtTime(v * 0.16, ctx.currentTime, 0.3); },
};
