// Late-night NYC piano & brushes duo, played live with a real piano sample set.
// Original 16-bar tune: the right hand states the head (block chords on long notes), then improvises;
// the left hand covers bass notes and chord shells. Drums are synthesised brushes and ride.
// Samples: FluidR3_GM acoustic grand by Frank Wen, MIT licence, via gleitz/midi-js-soundfonts; in /audio.
(() => {
  const btn = document.getElementById('snd');
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { btn?.remove(); return; }

  const KEY = 'kd-sound';
  const BPM = 92, BEAT = 60 / BPM, SW = 0.64, VOL = 0.45;
  const PC = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const n2m = (n) => { const m = n.match(/^([A-G]b?)(\d)$/); return 12 * (+m[2] + 1) + PC[m[1]]; };
  const NOTES = ['C2', 'Eb2', 'Gb2', 'A2', 'C3', 'Eb3', 'Gb3', 'A3', 'C4', 'Eb4', 'Gb4', 'A4', 'C5', 'Eb5', 'Gb5', 'A5', 'C6'];

  // 16 bars in F. r: bass note, sh: left-hand shell (3rd + 7th), v: rootless voicing,
  // ct: chord-tone pitch classes, sc: scale pitch classes for lines
  const C = (r, sh, v, ct, sc) => ({ r, sh, v, ct, sc });
  const Gm9 = C(43, [46, 53], [58, 62, 65, 69], [7, 10, 2, 5, 9], [7, 9, 10, 0, 2, 4, 5]);
  const C13 = C(36, [52, 58], [58, 64, 69, 74], [0, 4, 7, 10, 2, 9], [0, 2, 4, 5, 7, 9, 10]);
  const F9 = C(41, [45, 52], [57, 60, 64, 67], [5, 9, 0, 4, 7], [5, 7, 9, 10, 0, 2, 4]);
  const Dm9 = C(38, [53, 60], [53, 57, 60, 64], [2, 5, 9, 0, 4], [2, 4, 5, 7, 9, 10, 0]);
  const C7b9 = C(36, [52, 58], [52, 55, 58, 61], [0, 4, 7, 10, 1], [0, 1, 3, 4, 6, 7, 9, 10]);
  const D7b9 = C(38, [54, 60], [54, 60, 63, 69], [2, 6, 9, 0, 3], [2, 3, 5, 6, 8, 9, 11, 0]);
  const Bb9 = C(34, [50, 57], [57, 60, 62, 64], [10, 2, 5, 9, 0], [10, 0, 2, 4, 5, 7, 9]);
  const Eb9 = C(39, [55, 61], [55, 58, 61, 65], [3, 7, 10, 1, 5], [3, 5, 7, 9, 10, 0, 1]);
  const Am9 = C(45, [48, 55], [60, 64, 67, 71], [9, 0, 4, 7, 11], [9, 11, 0, 2, 4, 5, 7]);
  const FORM = [Gm9, C13, F9, Dm9, Gm9, C7b9, F9, D7b9, Bb9, Eb9, Am9, D7b9, Gm9, C13, F9, D7b9];

  // original head (right hand), per bar [midi | null, beats]
  const HEAD = [
    [[null, 1], [69, 0.5], [70, 0.5], [74, 1.5], [72, 0.5]],
    [[70, 1], [69, 0.5], [67, 0.5], [64, 2]],
    [[null, 0.5], [65, 0.5], [69, 0.5], [72, 0.5], [76, 1], [74, 1]],
    [[72, 1.5], [69, 0.5], [65, 1], [64, 1]],
    [[null, 1], [70, 0.5], [74, 0.5], [77, 1.5], [76, 0.5]],
    [[73, 1], [70, 0.5], [67, 0.5], [64, 1], [61, 1]],
    [[69, 1.5], [67, 0.5], [65, 2]],
    [[null, 0.5], [66, 0.5], [69, 0.5], [72, 0.5], [75, 1], [74, 1]],
    [[null, 0.5], [69, 0.5], [72, 0.5], [74, 0.5], [77, 1.5], [76, 0.5]],
    [[77, 1], [73, 0.5], [70, 0.5], [67, 2]],
    [[null, 1], [64, 0.5], [67, 0.5], [71, 1], [72, 1]],
    [[75, 1.5], [74, 0.5], [72, 0.5], [69, 0.5], [66, 1]],
    [[null, 0.5], [70, 0.5], [74, 0.5], [77, 0.5], [81, 1.5], [79, 0.5]],
    [[76, 1], [74, 0.5], [70, 0.5], [69, 2]],
    [[67, 1], [69, 0.5], [72, 0.5], [76, 2]],
    [[null, 2], [75, 0.5], [74, 0.5], [72, 0.5], [69, 0.5]],
  ];

  let ctx, master, room, drums, noiseBuf, playing = false, loading = null, timer = null, nextBeat = 0, beat = 0, bar = 14, lastRH = 72;
  const raw = {}, bank = [];

  function prefetch() {
    if (prefetch.p) return prefetch.p;
    prefetch.p = Promise.all(NOTES.map((n) => fetch(`audio/piano/${n}.mp3`).then((r) => r.arrayBuffer()).then((ab) => { raw[n] = ab; }).catch(() => {})));
    return prefetch.p;
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 2500));
  addEventListener('load', () => idle(() => prefetch(), { timeout: 4000 }));
  async function load() {
    await prefetch();
    await Promise.all(NOTES.map(async (n) => { if (!raw[n]) return; try { bank.push({ m: n2m(n), buf: await ctx.decodeAudioData(raw[n].slice(0)) }); } catch (e) {} }));
    bank.sort((a, b) => a.m - b.m);
  }

  function impulse(sec, decay) {
    const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 2.2; comp.attack.value = 0.015;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 6000; air.gain.value = -3;
    master.connect(air); air.connect(comp); comp.connect(ctx.destination);
    room = ctx.createConvolver(); room.buffer = impulse(2.8, 3.4);
    const wet = ctx.createGain(); wet.gain.value = 0.26; room.connect(wet); wet.connect(master);
    drums = ctx.createGain(); drums.gain.value = 1.1; drums.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  // ---- piano ----
  const hum = () => (Math.random() - 0.5) * 0.014;
  function key(midi, t, dur, vel) {
    if (!bank.length) return;
    let s = bank[0]; for (const x of bank) if (Math.abs(x.m - midi) < Math.abs(s.m - midi)) s = x;
    const src = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    src.buffer = s.buf; src.playbackRate.value = Math.pow(2, (midi - s.m) / 12);
    lp.type = 'lowpass'; lp.frequency.value = 1800 + vel * 5200;               // softer touch = darker tone
    const gain = 0.3 * vel * vel;
    g.gain.setValueAtTime(gain, t); g.gain.setValueAtTime(gain, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.45);
    src.connect(lp); lp.connect(g); g.connect(master); g.connect(room);
    src.start(t); src.stop(t + dur + 0.5);
  }
  const chord = (ns, t, dur, vel, spread = 0.012) => ns.forEach((m, i) => key(m, t + i * spread + hum() * 0.5, dur, vel * (0.92 + Math.random() * 0.1)));

  // ---- brushes & ride (synthesised) ----
  function nz(t, type, f, q, a, p, rel, wet = true) {
    const n = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
    n.connect(fl); fl.connect(g); g.connect(drums); if (wet) g.connect(room);
    n.start(t, Math.random()); n.stop(t + a + rel + 0.05);
  }
  const swirl = (t) => nz(t, 'bandpass', 1800 + Math.random() * 900, 0.5, BEAT * 0.45, 0.012, BEAT * 0.5);   // circular brush stroke
  const slap = (t, v) => nz(t, 'bandpass', 2400, 0.7, 0.004, 0.05 * v, 0.16);                              // brush on 2 & 4
  function ride(t, v) {
    nz(t, 'highpass', 7000, 0.6, 0.002, 0.024 * v, 0.7);
    [3100, 4700, 6200].forEach((fr) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = fr; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.0022 * v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.65); });
  }
  const chick = (t) => nz(t, 'bandpass', 5600, 1.4, 0.002, 0.018, 0.05, false);
  function feather(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.3); }

  // ---- improvised right-hand line: chord tones on beats, scale/approach tones between ----
  const pcIn = (m, set) => set.includes(((m % 12) + 12) % 12);
  function line(ch, nextCh, density) {
    const ev = []; let m = lastRH, e = Math.random() < 0.4 ? 1 : 0;
    const lo = 64, hi = 86;
    while (e < 8) {
      if (Math.random() > density) { e += 1; continue; }
      const onBeat = e % 2 === 0, dir = m > 80 ? -1 : m < 68 ? 1 : (Math.random() < 0.5 ? -1 : 1);
      let cand = m + dir;
      const want = onBeat ? ch.ct : ch.sc;
      for (let k = 0; k < 4 && !pcIn(cand, want); k++) cand += dir;
      // chromatic approach into the next bar's chord tone on the last eighth
      if (e === 7 && Math.random() < 0.5) { let tgt = cand; for (let k = 0; k < 3 && !pcIn(tgt, nextCh.ct); k++) tgt += dir; cand = tgt - dir; }
      m = Math.max(lo, Math.min(hi, cand));
      const len = Math.random() < 0.15 && e < 6 ? 2 : 1;
      ev.push({ e, m, d: len, acc: onBeat ? 0.82 : 0.68 });
      e += len;
    }
    lastRH = m;
    return ev;
  }
  const at = (barT, pos) => barT + Math.floor(pos) * BEAT + (pos % 1 > 0.3 ? BEAT * SW : 0);

  const LH = [[[0, 'r'], [1.5, 's']], [[0, 'r'], [2, 's']], [[0, 'b'], [2.5, 's']], [[0, 'r'], [1.5, 's'], [3.5, 's']], [[0, 'b'], [2, 'r5']]];
  function schedule() {
    const ahead = ctx.currentTime + 0.5;
    while (nextBeat < ahead) {
      const b = bar % 16, ch = FORM[b], nx = FORM[(b + 1) % 16], bt = beat % 4, t = nextBeat, barT = t - bt * BEAT;
      const chorus = Math.floor(bar / 16), kind = bar < 16 ? 'intro' : ['head', 'solo', 'solo'][(chorus - 1) % 3];
      if (bt === 0) {
        // left hand: bass note + shells, a few rhythmic shapes
        LH[(Math.random() * LH.length) | 0].forEach(([p, what]) => {
          const tt = at(barT, p) + hum();
          if (what === 'r') key(ch.r, tt, BEAT * 1.6, 0.62);
          if (what === 'r5') key(ch.r + 7, tt, BEAT * 1.4, 0.5);
          if (what === 's') chord(ch.sh, tt, BEAT * (p % 1 ? 0.9 : 1.4), 0.5, 0.006);
          if (what === 'b') chord([ch.r].concat(ch.sh), tt, BEAT * 1.8, 0.55, 0.01);
        });
        if (kind === 'intro') chord(ch.v.map((x) => x + 12), at(barT, 0.5), BEAT * 3, 0.42, 0.03);
        if (kind === 'head') {
          let pos = 0;
          HEAD[b].forEach(([m, d]) => {
            if (m !== null) {
              const tt = at(barT, pos) + hum();
              key(m, tt, d * BEAT * 0.95, 0.86);
              if (d >= 1) chord(ch.v.map((x) => { let y = x; while (y >= m) y -= 12; while (y < m - 12) y += 12; return y; }).filter((y) => y > 54), tt + 0.004, d * BEAT * 0.9, 0.5, 0.004);
            }
            pos += d;
          });
          lastRH = 74;
        } else if (kind === 'solo') {
          const second = (chorus - 1) % 3 === 2, dens = second ? 0.55 : 0.78;
          if (b % 4 === 3 && Math.random() < 0.6) {          // breathe: answer the phrase with a voicing instead of notes
            chord(ch.v.map((x) => x + 12), at(barT, 0.5), BEAT * 2, 0.55, 0.02);
          } else {
            line(ch, nx, dens).forEach((x) => key(x.m, at(barT, x.e / 2) + hum(), x.d * BEAT * 0.5 * 0.95, x.acc));
          }
          if (second && b % 2 === 0) chord(ch.v.map((x) => x + 12), at(barT, 2.5), BEAT * 1.2, 0.5, 0.008);
        }
      }
      // brushes: swirl every beat, slap on 2 & 4, light ride pattern, hat chick, feathered kick
      swirl(t);
      if (bt % 2 === 1) { slap(t, 1); chick(t); }
      ride(t, bt % 2 === 0 ? 0.9 : 0.7); if (bt % 2 === 1) ride(t + BEAT * SW, 0.5);
      if (bt % 2 === 0 && Math.random() < 0.5) feather(t);
      beat++; nextBeat += BEAT; if (beat % 4 === 0) bar++;
    }
  }

  // iPhone: web audio follows the ring/silent switch unless the page plays as media.
  // Ask for the 'playback' audio session (Safari 17+) and, as a fallback, loop a silent media element.
  let silentEl = null;
  function unlockMobile() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (silentEl) return;
    const rate = 8000, n = rate / 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    silentEl = document.createElement('audio');
    silentEl.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.setAttribute('x-webkit-airplay', 'deny');
    silentEl.play().catch(() => {});
  }

  const lbl = document.getElementById('snd-t');
  function setBtn(state) {            // 'on' | 'off' | 'armed'
    if (!btn) return;
    ['on', 'off', 'armed'].forEach((c) => btn.classList.toggle(c, c === state));
    btn.setAttribute('aria-pressed', String(state === 'on'));
    if (lbl) lbl.textContent = state === 'on' ? 'Sound on' : state === 'off' ? 'Muted' : 'Tap for sound';
  }
  async function start() {
    if (playing) return;
    playing = true; setBtn('on');
    unlockMobile();
    if (!ctx) build();
    ctx.resume();
    if (!loading) loading = load();
    await loading;
    if (!playing) return;
    if (!timer) { nextBeat = ctx.currentTime + 0.15; beat = 0; bar = 14; timer = setInterval(schedule, 90); schedule(); }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(VOL, ctx.currentTime, 0.8);
  }
  function stop() {
    if (!ctx || !playing) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    playing = false; setBtn('off');
    setTimeout(() => { if (!playing) { clearInterval(timer); timer = null; ctx.suspend(); } }, 1500);
  }

  btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (playing) { stop(); localStorage.setItem(KEY, '0'); } else { start(); localStorage.setItem(KEY, '1'); }
  });
  const wantsSound = () => localStorage.getItem(KEY) !== '0';
  setBtn(wantsSound() ? 'armed' : 'off');
  // try to play as soon as the site opens; browsers allow this only for sites the visitor
  // already engages with, otherwise the first click/tap/key below starts it
  function tryAutoplay() {
    if (!wantsSound() || playing) return;
    try {
      if (!ctx) build();
      ctx.resume().then(() => { if (ctx.state === 'running' && !playing && wantsSound()) start(); }).catch(() => {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', tryAutoplay); else tryAutoplay();
  const first = (e) => {
    if (e && e.target && e.target.closest && e.target.closest('#snd')) return;
    if (wantsSound()) start();
    ['pointerdown', 'click', 'touchend', 'keydown'].forEach((ev) => removeEventListener(ev, first, true));
  };
  ['pointerdown', 'click', 'touchend', 'keydown'].forEach((ev) => addEventListener(ev, first, true));
  window.KDSound = { start, stop };

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !playing) return;
    if (document.hidden) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); ctx.suspend(); }
    else { ctx.resume(); master.gain.setTargetAtTime(VOL, ctx.currentTime, 0.8); }
  });
})();
