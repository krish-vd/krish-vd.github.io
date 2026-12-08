(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const G = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  const CORE = (window.CORE = window.CORE || { target: 0, x: 0, dim: 1, s: 1, mx: 0, my: 0 });

  /* ---------- scramble text ---------- */
  const GLYPHS = '!<>-_\\/[]{}=+*^?#01ABCDEFXZ$%';
  function scramble(el, text, dur = 700) {
    if (RM) { el.textContent = text; return; }
    const from = el.textContent, len = Math.max(from.length, text.length), t0 = performance.now();
    cancelAnimationFrame(el._scr);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur); let out = '';
      for (let i = 0; i < len; i++) {
        const reveal = i / len < p * 1.15 - 0.15;
        out += reveal ? (text[i] || '') : (i < text.length ? (text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]) : '');
      }
      el.textContent = out;
      if (p < 1) el._scr = requestAnimationFrame(step); else el.textContent = text;
    };
    el._scr = requestAnimationFrame(step);
  }

  /* ---------- clock ---------- */
  const clockEl = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const tickClock = () => { if (clockEl) clockEl.textContent = fmt.format(new Date()); };
  const nyEl = $('#ny-clock');
  const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true });
  const tickNY = () => { if (nyEl) nyEl.textContent = nyFmt.format(new Date()); };
  tickClock(); tickNY(); setInterval(() => { tickClock(); tickNY(); }, 1000);

  /* ---------- hero phrase cycler ---------- */
  const phrases = ['built 50 Claude quant skills', 'build agentic AI for the AI SOC', 'built a local-first code search engine', 'built a transformer from scratch', 'built a multi-agent red-team debate', 'built a reverse DCF analyst agent', 'built a due-diligence research agent'];
  const scrEl = $('#scr'); let pi = 0;
  setInterval(() => { pi = (pi + 1) % phrases.length; if (scrEl) scramble(scrEl, phrases[pi], 900); }, 3200);

  /* ---------- scroll cue fades away once the visitor starts scrolling ---------- */
  const cue = $('#scroll-cue');
  if (cue) addEventListener('scroll', () => { cue.style.opacity = Math.max(0, 1 - scrollY / (innerHeight * 0.22)).toFixed(3); }, { passive: true });

  /* ---------- mobile menu ---------- */
  const burger = $('#burger'), mmenu = $('#mmenu');
  burger?.addEventListener('click', () => { const o = mmenu.classList.toggle('open'); burger.textContent = o ? 'Close' : 'Menu'; });
  $$('#mmenu a').forEach((a) => a.addEventListener('click', () => { mmenu.classList.remove('open'); burger.textContent = 'Menu'; }));

  /* ---------- live research visuals (work without GSAP) ---------- */
  const attn = $('#attn'), attnLbl = $('#attn-lbl');
  if (attn) {
    const n = 12, cells = [];
    for (let i = 0; i < n * n; i++) { const c = document.createElement('i'); attn.appendChild(c); cells.push(c); }
    let head = 0;
    const sample = () => {
      head = (head + 1) % 8;
      const span = 0.6 + Math.random() * 2.4, shift = (Math.random() * 3 - 1.5) | 0, glob = Math.random() < 0.3 ? (Math.random() * n) | 0 : -1;
      for (let r = 0; r < n; r++) {
        const logits = []; let mx = -1e9;
        for (let c = 0; c < n; c++) { let l = -Math.abs(r + shift - c) / span + Math.random() * 0.9; if (c === glob) l += 1.6; if (c > r + 2 && head % 2) l -= 3; logits.push(l); mx = Math.max(mx, l); }
        const ex = logits.map((l) => Math.exp(l - mx)), sum = ex.reduce((a, b) => a + b, 0);
        ex.forEach((e, c) => { cells[r * n + c].style.opacity = (0.04 + Math.min(1, (e / sum) * 2.4)).toFixed(3); });
      }
      if (attnLbl) attnLbl.textContent = `head ${(head % 4) + 1} · layer ${((head / 4) | 0) + 1}`;
    };
    sample(); if (!RM) setInterval(sample, 1500);
  }

  const pr = $('#pr'), prLbl = $('#pr-lbl');
  if (pr) {
    const P = [[40, 40], [130, 28], [230, 45], [290, 110], [210, 165], [110, 170], [30, 125], [160, 100]];
    const E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [0, 7], [1, 7], [2, 7], [3, 7], [5, 7], [6, 7], [7, 4], [4, 2], [6, 5], [3, 2]];
    const NS = 'http://www.w3.org/2000/svg';
    E.forEach(([a, b]) => { const l = document.createElementNS(NS, 'line'); l.setAttribute('x1', P[a][0]); l.setAttribute('y1', P[a][1]); l.setAttribute('x2', P[b][0]); l.setAttribute('y2', P[b][1]); pr.appendChild(l); });
    const circ = P.map(([x, y], i) => {
      const h = document.createElementNS(NS, 'circle'); h.setAttribute('class', 'h'); h.setAttribute('cx', x); h.setAttribute('cy', y); h.setAttribute('r', 16); pr.appendChild(h);
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'n'); c.setAttribute('cx', x); c.setAttribute('cy', y); pr.appendChild(c);
      const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x + 12); t.setAttribute('y', y - 10); pr.appendChild(t);
      return { c, t };
    });
    const n = P.length, out = Array(n).fill(0); E.forEach(([a]) => out[a]++);
    let rank = Array(n).fill(1 / n), it = 0;
    const draw = () => rank.forEach((v, i) => { circ[i].c.setAttribute('r', (3 + v * 60).toFixed(2)); circ[i].t.textContent = v.toFixed(3); });
    const step = () => {
      if (it >= 28) { if (it > 44) { rank = Array(n).fill(1 / n); it = 0; } else it++; draw(); return; }
      const nx = Array(n).fill((1 - 0.85) / n);
      E.forEach(([a, b]) => { nx[b] += 0.85 * rank[a] / out[a]; });
      rank = nx; it++; draw(); if (prLbl) prLbl.textContent = 'iter ' + String(it).padStart(2, '0');
    };
    draw(); if (!RM) setInterval(step, 140); else { for (let i = 0; i < 40; i++) step(); }
  }

  /* ---------- core state from scroll (no GSAP needed) ---------- */
  const secs = $$('[data-shape]');
  const hudShape = $('#hud-shape'), hudIdx = $('#hud-idx'), hudSec = $('#hud-sec'), hudPct = $('#hud-pct'), hudBar = $('#hud-bar');
  let lastIdx = -1;
  const pjPrev = $('#pj-prev'), pjNext = $('#pj-next');
  const totop = $('#totop'), totopRing = $('#totop-ring');
  const box = (el) => (el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el).getBoundingClientRect();
  let boxes = [], camBoxes = [];
  const camSecs = $$('[data-cam]');
  const flashEl = $('#flash');
  const measure = () => {
    boxes = secs.map((el) => { const r = box(el); return { top: r.top + scrollY, h: r.height }; });
    camBoxes = camSecs.map((el) => { const r = box(el); return { top: r.top + scrollY, h: r.height }; });
  };
  const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  // camera keyframes per section: data-cam="z0,z1", data-cy="y0,y1"; data-sc scrim; data-vis particle core
  function updateCam() {
    if (!camBoxes.length) return;
    const mid = innerHeight * 0.5, sy = scrollY;
    let i = 0, p = 0;
    for (let j = 0; j < camBoxes.length; j++) { const top = camBoxes[j].top - sy; if (top <= mid) { i = j; p = Math.min(1, Math.max(0, (mid - top) / Math.max(1, camBoxes[j].h))); } }
    const d = camSecs[i].dataset, nd = (camSecs[i + 1] || camSecs[i]).dataset;
    const [z0, z1] = d.cam.split(',').map(Number), [y0, y1] = (d.cy || '5,5').split(',').map(Number);
    CORE.cz = z0 + (z1 - z0) * p; CORE.cy = y0 + (y1 - y0) * sstep(0, 0.45, p);
    // inside Times Square: a camera operator's pass — look to one side, hold, sweep across,
    // truck toward the screens, ease forward while looking, bank slightly into each pan
    if (camSecs[i].id === 'times-square') {
      const env = sstep(0.42, 0.52, p) * (1 - sstep(0.64, 0.76, p));   // face the portal before it opens
      const sn = Math.sin(p * Math.PI * 3), shaped = Math.sign(sn) * Math.pow(Math.abs(sn), 0.55);
      // at eye level: turn your head to the screens on each side, look up, keep walking up the median
      CORE.yaw = shaped * 0.5 * env;
      CORE.cx = -shaped * 0.07 * env;
      // slow, deliberate final approach to the portal while its doors open
      // steady walk, then a gentle slow-down over the last quarter that hands over at walking pace (no stop at the door)
      const A = 1.1219, B = 0.1469, t = p - 0.75;
      const pw = p < 0.75 ? A * p : 0.75 * A + A * t - (A - B) * t * t / 0.5;
      CORE.cz = z0 + (z1 - z0) * (pw - Math.sin(pw * Math.PI * 6) / (Math.PI * 6) * 0.45 * env);
      CORE.cy += Math.abs(Math.sin(p * Math.PI * 90)) * 0.004 * env;          // footsteps
      CORE.roll = -CORE.yaw * 0.04;
      CORE.lift = 0.07 * Math.abs(shaped) * env;
    } else { CORE.yaw = 0; CORE.cx = 0; CORE.roll = 0; CORE.lift = 0; }
    // through the doors of One Times Square and up the atrium; the roof deck for the finale
    const id = camSecs[i].id;
    let mode = 'city', flash = 0, enter = 0;
    if (id === 'times-square') enter = sstep(0.8, 0.96, p);
    if (d.in) {
      mode = 'in';
      const [ya, yb, ta, tb] = d.in.split(',').map(Number);
      if (id === 'about') {
        // out of the light, down the corridor, through the inner doors, into the lobby; look up; rise
        // keep walking: through the portal, down the corridor, through the inner doors, into the lobby; look up; rise
        // keep walking at the same pace through the doorway and down the corridor, easing to a stop in the lobby
        const dvh = p * camBoxes[i].h / innerHeight * 100, u = Math.min(1, dvh / 45), tt = u - 0.75;
        const walk = u < 0.75 ? 1.1429 * u : 0.8571 + 1.1429 * tt - 2.2857 * tt * tt;
        const at = (v) => Math.min(1, v * innerHeight / 100 / camBoxes[i].h);   // a scroll distance (vh) as section progress
        CORE.iz = 32.85 - 29.85 * walk;
        CORE.iy = ya + (yb - ya) * sstep(at(78), 1, p) + Math.abs(Math.sin(walk * Math.PI * 18)) * 0.05 * (1 - walk);
        CORE.ith = 0;
        CORE.ipitch = 0.02 + 0.62 * sstep(at(40), at(58), p) * (1 - sstep(at(64), at(84), p));
      } else {
        CORE.iz = 0; CORE.iy = ya + (yb - ya) * sstep(0, 0.55, p); CORE.ith = ta + (tb - ta) * sstep(0, 0.5, p);
        CORE.ipitch = 0.05 - 0.05 * Math.sin(Math.PI * sstep(0, 0.55, p));
      }
      if (id === 'contact') {
        // the last section can only scroll until its middle meets the viewport middle: remap so the finale completes
        p = Math.min(1, p / Math.max(0.3, 1 - innerHeight * 0.5 / Math.max(1, camBoxes[i].h)));
        // express ride to the roof, out onto the glass skywalk, look down into Times Square, then take in the whole city
        CORE.iy = ya + (yb - ya) * sstep(0, 0.08, p);   // certifications is the top floor: straight up through the skylight
        CORE.iz = 35.4 * sstep(0.1, 0.36, p);
        CORE.ith = ta + (tb - ta) * sstep(0, 0.12, p) + 0.3 * sstep(0.46, 1, p);
        CORE.ipitch = 0.05 - 0.72 * sstep(0.12, 0.32, p) + 0.4 * sstep(0.44, 1, p);
      }
    }
    if (mode === 'in') enter = 1;   // the portal stays open behind you
    CORE.mode = mode; CORE.enter = enter; CORE.flash = flash;
    if (flashEl) flashEl.style.opacity = flash.toFixed(3);
    const k = sstep(0.86, 1, p);
    CORE.sc = +d.sc + (+nd.sc - +d.sc) * k; CORE.vis = +d.vis + (+nd.vis - +d.vis) * k;
    // no glowing particle haze at the threshold: the core appears only once you are inside the lobby
    if (id === 'times-square') CORE.vis = 0;
    if (id === 'about') CORE.vis *= sstep(Math.min(1, 50 * innerHeight / 100 / camBoxes[i].h), Math.min(1, 72 * innerHeight / 100 / camBoxes[i].h), p);
    document.documentElement.style.setProperty('--sc', CORE.sc.toFixed(3));
  }
  measure(); addEventListener('resize', measure); addEventListener('load', measure);
  window.__measureSecs = measure;
  function updateCore() {
    const mid = innerHeight * 0.5, sy = scrollY;
    let i = 0, k = 0;
    for (let j = 0; j < boxes.length; j++) {
      const top = boxes[j].top - sy;
      if (top <= mid) { i = j; const p = (mid - top) / Math.max(1, boxes[j].h); k = j < secs.length - 1 ? Math.min(1, Math.max(0, (p - 0.78) / 0.22)) : 0; }
    }
    const a = secs[i].dataset, b = (secs[i + 1] || secs[i]).dataset, lerp = (x, y) => +x + (+y - +x) * k;
    CORE.target = i + k; CORE.x = lerp(a.x, b.x); CORE.dim = lerp(a.dim, b.dim); CORE.s = lerp(a.s, b.s);
    const cur = k > 0.5 ? i + 1 : i;
    if (cur !== lastIdx) {
      lastIdx = cur; const d = secs[cur].dataset;
      if (hudShape) scramble(hudShape, d.name, 500);
      if (hudSec) scramble(hudSec, d.sec, 500);
      if (hudIdx) hudIdx.textContent = String(cur + 1).padStart(2, '0');
      setActiveNav(secs[cur].id);
    }
    const max = document.documentElement.scrollHeight - innerHeight, pct = max > 0 ? scrollY / max : 0;
    CORE.p = pct;
    updateCam();
    if (totop) { totop.classList.toggle('show', scrollY > innerHeight * 0.8); totopRing.style.strokeDashoffset = (163.4 * (1 - pct)).toFixed(1); }
    if (hudPct) hudPct.textContent = String(Math.round(pct * 100)).padStart(3, '0');
    if (hudBar) hudBar.style.transform = `scaleY(${pct})`;
  }

  /* ---------- nav: active indicator + hide on scroll ---------- */
  const navLinks = $$('#nav-links a'), ind = $('#nav-ind'), nav = $('#nav');
  const navCta = $('.nav-cta');
  function setActiveNav(id) {
    let hit = null;
    if (navCta) navCta.classList.toggle('away', id === 'contact');
    const alias = { about: 'about-in', contact: 'reach' };
    navLinks.forEach((a) => { const h = a.getAttribute('href'), on = h === '#' + id || h === '#' + (alias[id] || ''); a.classList.toggle('act', on); if (on) hit = a; });
    if (ind) { if (hit) { ind.style.opacity = 1; ind.style.left = hit.offsetLeft + 'px'; ind.style.width = hit.offsetWidth + 'px'; } else ind.style.opacity = 0; }
  }
  // hide the nav only on deliberate scrolls (desktop); on touch screens it stays put
  const TOUCH = matchMedia('(hover: none), (pointer: coarse)').matches;
  let lastY = 0, run = 0;
  function navHide() {
    if (!nav || TOUCH) return;
    const y = scrollY, d = y - lastY; lastY = y;
    if (Math.abs(d) < 1) return;
    run = Math.sign(d) === Math.sign(run) ? run + d : d;
    if (y < 300 || mmenu.classList.contains('open') || run < -24) nav.classList.remove('hide');
    else if (run > 60) nav.classList.add('hide');
  }

  /* ---------- pointer → core tilt, cursor, spotlight ---------- */
  addEventListener('pointermove', (e) => { CORE.mx = e.clientX / innerWidth - 0.5; CORE.my = e.clientY / innerHeight - 0.5; }, { passive: true });
  $$('.spot').forEach((el) => el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px');
  }));
  $$('.nav-links a, .mmenu a').forEach((a) => { const t = a.textContent; a.addEventListener('mouseenter', () => { if (a.childElementCount === 0) scramble(a, t, 400); }); });

  if (!G) {
    // Libraries failed to load: plain scrolling, everything visible.
    $('#boot')?.remove();
    addEventListener('scroll', () => { updateCore(); navHide(); }, { passive: true });
    updateCore();
    return;
  }

  gsap.registerPlugin(ScrollTrigger, ...(typeof SplitText !== 'undefined' ? [SplitText] : []));
  ScrollTrigger.config({ ignoreMobileResize: true });
  ScrollTrigger.addEventListener('refresh', () => window.__measureSecs && window.__measureSecs());

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (!RM && typeof Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); let el = id === '#top' ? 0 : $(id); if (el === null) return;
    if (id === '#reach') el = document.documentElement.scrollHeight - innerHeight;   // the contact page is the end of the site: land with all of it in view
    e.preventDefault();
    if (lenis) lenis.scrollTo(el, { offset: typeof el === 'number' ? 0 : -96, duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });   // land on the content, just under the nav
    else (typeof el === 'number' ? scrollTo({ top: el, behavior: 'smooth' }) : el.scrollIntoView({ behavior: 'smooth' }));
  }));
  gsap.ticker.add(() => { updateCore(); navHide(); });

  /* ---------- custom cursor ---------- */
  if (FINE && !RM) {
    document.documentElement.classList.add('has-cursor');
    const dot = $('.cur-dot'), ring = $('.cur-ring'), lbl = $('#cur-lbl');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.08 }), dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', (e) => {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerover', (e) => { ring.classList.toggle('hot', !!e.target.closest('a,button,.chip,[data-tilt]')); });
    document.addEventListener('pointerdown', () => gsap.to(ring, { scale: 0.8, duration: 0.15, yoyo: true, repeat: 1 }));
  }

  /* ---------- magnetic buttons ---------- */
  if (FINE) $$('[data-magnetic]').forEach((el) => {
    const xT = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1,.35)' }), yT = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1,.35)' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); xT((e.clientX - r.left - r.width / 2) * 0.35); yT((e.clientY - r.top - r.height / 2) * 0.45); });
    el.addEventListener('pointerleave', () => { xT(0); yT(0); });
  });

  /* ---------- 3D tilt on project cards ---------- */
  $$('[data-tilt]').forEach((el) => { const t = el.querySelector('h3'), txt = t.textContent; el.addEventListener('mouseenter', () => scramble(t, txt, 500)); });

  /* ---------- marquees driven by scroll velocity ---------- */
  $$('.marquee').forEach((mq) => {
    const tr = mq.querySelector('.mq-track'); tr.innerHTML += tr.innerHTML;
    const dir = +mq.dataset.dir || 1; let x = 0, skew = 0;
    gsap.ticker.add((time, dt) => {
      const v = lenis ? lenis.velocity : 0, half = tr.scrollWidth / 2;
      x -= (dt * 0.035 + Math.min(Math.abs(v), 30) * 0.06) * dir;
      if (x <= -half) x += half; if (x > 0) x -= half;
      skew += (Math.max(-3, Math.min(3, v * -0.06)) - skew) * 0.08;
      tr.style.transform = `translate3d(${x}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    });
  });

  /* ---------- page-wide progress bar ---------- */
  gsap.to('.hud-progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  /* ---------- hero intro (prepared now, played after boot) ---------- */
  const intro = gsap.timeline({ paused: true });
  async function buildIntro() {
    try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
    const hasSplit = typeof SplitText !== 'undefined';
    if (hasSplit) {
      const name = SplitText.create('.hn', { type: 'chars', mask: 'chars' });
      intro.from(name.chars, { yPercent: 115, rotate: 6, duration: 1.4, ease: 'expo.out', stagger: 0.05, onComplete: () => name.revert() }, 0.1);
    } else intro.from('.hn', { yPercent: 40, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.1 }, 0.1);
    intro.from('.hero-top > *', { y: -20, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.4)
      .from('.hero-bot', { opacity: 0, y: 30, duration: 1.2, ease: 'expo.out' }, 0.6)
      .from('.hero-roles .chip, .hero-ctas .btn', { y: 20, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, 0.75)
      .from('.hud-rings', { scale: 0.6, opacity: 0, rotate: -60, duration: 2.2, ease: 'expo.out' }, 0)
      .from('.hud > *, .nav > *', { opacity: 0, duration: 1, stagger: 0.05 }, 0.8);

    // scroll-out parallax for the hero
    gsap.to('.hero-name', { yPercent: -22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-bot, .hero-top', { opacity: 0, y: -40, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: '80% top', scrub: true } });
    gsap.to('.hud-rings', { scale: 1.6, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '70% top', scrub: true } });

    // section titles: masked word reveal
    $$('.st').forEach((el) => {
      if (hasSplit) {
        const s = SplitText.create(el, { type: 'words', mask: 'words', wordsClass: 'w' });
        gsap.from(s.words, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: el, start: 'top 85%' } });
      } else gsap.from(el, { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    });

    // statement: words light up as you scroll
    const st = $('#statement');
    if (st && hasSplit) {
      const s = SplitText.create(st, { type: 'words' });
      gsap.fromTo(s.words, { opacity: 0.12 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: st, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    }
    ScrollTrigger.refresh();
  }

  /* ---------- generic reveals ---------- */
  // panels resolve out of the scene: they drift up from a soft blur instead of sliding in from the screen edge
  gsap.set('[data-r]', { y: 70, opacity: 0, scale: 0.97, filter: 'blur(12px)' });
  ScrollTrigger.batch('[data-r]', {
    start: 'top 84%', once: true,
    onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.5, ease: 'expo.out', stagger: 0.11, overwrite: true, clearProps: 'filter' }),
  });
  $$('[data-scr]').forEach((el) => {
    const t = el.textContent;
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => { el.textContent = ''; scramble(el, t, 800); } });
  });

  /* ---------- Times Square interlude caption ---------- */
  gsap.fromTo('.ts-cap', { opacity: 0, y: 24 }, { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '#times-square', start: 'top 70%', end: 'top 20%', scrub: true } });
  gsap.to('.ts-cap, .ts-hint', { opacity: 0, y: -16, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '#times-square', start: '30% top', end: '48% top', scrub: true } });
  gsap.fromTo('.ts-sticky', { '--tsov': 1 }, { '--tsov': 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '#times-square', start: '30% top', end: '50% top', scrub: true } });

  /* ---------- counters ---------- */
  $$('[data-count]').forEach((el) => {
    const end = +el.dataset.count, o = { v: 0 };
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: end, duration: 2, ease: 'expo.out', onUpdate: () => (el.textContent = Math.round(o.v)) }) });
  });
  $$('.stat-bar i').forEach((el) => gsap.from(el, { scaleX: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));

  /* ---------- experience timeline ---------- */
  gsap.to('#tl-fill', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#tl', start: 'top 65%', end: 'bottom 65%', scrub: true } });
  $$('.xp').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 65%', onEnter: () => el.classList.add('on'), onLeaveBack: () => el.classList.remove('on') }));

  /* ---------- certs: rows cascade ---------- */
  $$('.ct').forEach((el) => { const n = el.querySelector('.ct-name'), t = n.textContent; el.addEventListener('mouseenter', () => scramble(n, t, 450)); });

  /* ---------- responsive pinned sections ---------- */
  let pjST = null;
  const mm = gsap.matchMedia();
  mm.add('all', () => {
    const track = $('#hz-track'), cur = $('#pj-cur'), prog = $('#pj-prog');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '#projects', pin: true, scrub: 1, start: 'top top', end: () => '+=' + dist() * 1.1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (self) => { prog.style.transform = `scaleX(${self.progress})`; const last = $$('.pc').length - 1, ix = Math.round(self.progress * last); cur.textContent = String(ix + 1).padStart(2, '0'); pjPrev.disabled = ix === 0; pjNext.disabled = ix === last; },
      },
    });
    $$('.pc').forEach((c) => {
      const rot = innerWidth < 901 ? 10 : 24;
      gsap.fromTo(c, { rotateY: -rot, z: -60, transformPerspective: 1600, transformOrigin: '50% 50%' }, { rotateY: rot, z: -60, ease: 'none', immediateRender: true,
        scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    pjST = tween.scrollTrigger;
    return () => { pjST = null; pjPrev.disabled = false; pjNext.disabled = false; };
  });
  mm.add('(min-width: 901px) and (min-height: 700px)', () => {
    const cards = $$('.ag');
    cards.forEach((c, i) => {
      if (i === cards.length - 1) return;
      gsap.fromTo(c, { scale: 1, filter: 'brightness(1)' }, { scale: 0.95, filter: 'brightness(.78)', ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top 85%', end: 'top 25%', scrub: 1.2 } });
    });
  });
  $$('.pipe').forEach((p) => p.style.setProperty('--ph', p.offsetHeight - 60 + 'px'));

  /* ---------- project prev / next ---------- */
  function goProject(delta) {
    const cards = $$('.pc'), last = cards.length - 1;
    if (pjST) {
      const idx = Math.max(0, Math.min(last, Math.round(pjST.progress * last) + delta));
      const y = pjST.start + (pjST.end - pjST.start) * (idx / last);
      lenis ? lenis.scrollTo(y, { duration: 1.3, easing: (t) => 1 - Math.pow(1 - t, 4) }) : scrollTo({ top: y, behavior: 'smooth' });
    } else {
      let cur = 0; cards.forEach((c, i) => { if (c.getBoundingClientRect().top < innerHeight * 0.5) cur = i; });
      const t = cards[Math.max(0, Math.min(last, cur + delta))];
      lenis ? lenis.scrollTo(t, { offset: -90, duration: 1.2 }) : t.scrollIntoView({ behavior: 'smooth' });
    }
  }
  pjPrev?.addEventListener('click', () => goProject(-1));
  pjNext?.addEventListener('click', () => goProject(1));
  addEventListener('keydown', (e) => {
    if (!pjST || !pjST.isActive || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault(); goProject(e.key === 'ArrowRight' ? 1 : -1);
  });

  /* ---------- boot sequence ---------- */
  const boot = $('#boot');
  const done = () => { intro.play(); ScrollTrigger.refresh(); };
  const introReady = buildIntro();
  if (!boot || RM) { boot?.remove(); introReady.then(done); return; }
  if (lenis) lenis.stop();
  const lines = $$('#boot-log li'), num = $('#boot-num'), bar = $('#boot-bar'), o = { v: 0 };
  // a night skyline that builds itself as the counter climbs
  const bc = $('#boot-cv');
  if (bc) {
    const ctx = bc.getContext('2d'); let W = 0, H = 0;
    const logEl = $('#boot-log');
    const fitB = () => {
      // keep the skyline (and its scan line) entirely below the last log line, on every screen size
      const below = logEl ? innerHeight - logEl.getBoundingClientRect().bottom - 18 : innerHeight * 0.52;
      bc.style.height = Math.max(120, Math.min(innerHeight * 0.52, below)) + 'px';
      const d = Math.min(devicePixelRatio || 1, 2); W = bc.clientWidth; H = bc.clientHeight; bc.width = W * d; bc.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    fitB(); addEventListener('resize', fitB);
    const B = []; for (let x = -10; x < 3000;) { const w = 18 + Math.random() * 46; B.push({ x, w, h: 0.22 + Math.pow(Math.random(), 1.4) * 0.78, d: Math.random(), spire: Math.random() < 0.14, s: Math.random() * 1000 }); x += w + 2 + Math.random() * 7; }
    const ease = (u) => 1 - Math.pow(1 - u, 3);
    const draw = (t) => {
      if (!document.body.contains(bc)) return;
      const p = o.v / 100; ctx.clearRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, H, 0, 0); g.addColorStop(0, 'rgba(79,227,255,.10)'); g.addColorStop(0.5, 'rgba(154,134,255,.04)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      B.forEach((b) => {
        if (b.x > W) return;
        const e = ease(Math.min(1, Math.max(0, (p * 1.35 - b.d * 0.25 - (b.x / Math.max(1, W)) * 0.3) / 0.55)));
        const bh = b.h * H * 0.9 * e; if (bh < 1) return;
        const y = H - bh;
        ctx.fillStyle = 'rgba(9,11,18,.97)'; ctx.fillRect(b.x, y, b.w, bh);
        ctx.strokeStyle = 'rgba(125,241,255,' + (0.12 + 0.3 * e).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, y + 0.5, b.w - 1, bh);
        const cols = Math.max(1, Math.floor((b.w - 4) / 7)), rows = Math.floor((bh - 6) / 9);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const hsh = Math.sin(b.s + r * 17.3 + c * 7.1) * 43758.5453, rnd = hsh - Math.floor(hsh);
          if (rnd < 1 - p * 0.6 || Math.sin(t * 0.0015 + rnd * 60) < -0.75) continue;
          ctx.fillStyle = rnd > 0.97 ? 'rgba(154,134,255,.9)' : rnd > 0.91 ? 'rgba(125,241,255,.85)' : 'rgba(255,205,140,.78)';
          ctx.fillRect(b.x + 3 + c * 7, H - 9 - r * 9, 3, 4);
        }
        if (b.spire && e > 0.98) {
          const sh = 14 + b.w * 0.4; ctx.strokeStyle = 'rgba(125,241,255,.5)'; ctx.beginPath(); ctx.moveTo(b.x + b.w / 2, y); ctx.lineTo(b.x + b.w / 2, y - sh); ctx.stroke();
          ctx.fillStyle = 'rgba(255,70,70,' + (0.3 + 0.7 * Math.max(0, Math.sin(t * 0.004 + b.s))).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, y - sh, 2, 0, 7); ctx.fill();
        }
      });
      const sy = H - p * H * 0.95, sg = ctx.createLinearGradient(0, sy - 22, 0, sy + 2);
      sg.addColorStop(0, 'rgba(125,241,255,0)'); sg.addColorStop(1, 'rgba(125,241,255,.22)'); ctx.fillStyle = sg; ctx.fillRect(0, sy - 22, W, 24);
      ctx.fillStyle = 'rgba(125,241,255,.55)'; ctx.fillRect(0, sy, W, 1);
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
  let coreReady = false; addEventListener('core:ready', () => (coreReady = true), { once: true });
  const tl = gsap.timeline();
  tl.to(o, {
    v: 100, duration: 1.9, ease: 'power2.inOut',
    onUpdate: () => {
      num.textContent = String(Math.round(o.v)).padStart(3, '0'); bar.style.transform = `scaleX(${o.v / 100})`;
      const shown = Math.min(lines.length, Math.floor((o.v / 100) * lines.length + 0.3)); lines.forEach((l, i) => l.classList.toggle('on', i < shown));
    },
  });
  tl.add(async () => {
    tl.pause();
    await introReady;
    const t0 = performance.now(); while (!coreReady && performance.now() - t0 < 2500) await new Promise((r) => setTimeout(r, 50));
    tl.resume();
  });
  tl.to(boot, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut', onStart: done, onComplete: () => { boot.remove(); if (lenis) lenis.start(); } }, '+=0.25');
})();
