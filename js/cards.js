// Live 3D wireframe scenes for the project cards, one per project, drawn on 2D canvases.
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ST = '170,185,215', RD = '79,227,255', WH = '255,255,255', VI = '154,134,255', AM = '255,182,92';
  const rgba = (c, a) => `rgba(${c},${a})`;
  let seed = 7;
  const sr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // fit every scene inside the card art: scale to the shorter side (height-weighted) and sit
  // the centre a little low so tall parts clear the label row at the top
  function cam(w, h, ry, rx, dist = 6.2) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), f = Math.min(w * 0.85, h * 1.02) * 0.82;
    return (x, y, z) => {
      const X = x * cy + z * sy; let Z = -x * sy + z * cy;
      const Y = y * cx - Z * sx; Z = y * sx + Z * cx;
      const s = f / (Z + dist); return [w / 2 + X * s, h * 0.57 - Y * s, s];
    };
  }
  const mk = (ctx, P) => ({
    line(a, b, c, al, lw = 1) { const p = P(...a), q = P(...b); ctx.strokeStyle = rgba(c, al); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); },
    poly(pts, c, al, lw = 1, close = false) { ctx.strokeStyle = rgba(c, al); ctx.lineWidth = lw; ctx.beginPath(); pts.forEach((v, i) => { const p = P(...v); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); if (close) ctx.closePath(); ctx.stroke(); },
    dot(a, c, al, r) { const p = P(...a); ctx.fillStyle = rgba(c, al); ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.6, r * p[2] / 55), 0, 7); ctx.fill(); },
    text(a, s, c, al) { const p = P(...a); ctx.fillStyle = rgba(c, al); ctx.fillText(s, p[0] + 7, p[1] - 7); },
  });
  const circle = (r, y, n = 56) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

  const SCENES = {
    // Claude Quant Skills: 3D candlesticks + equity curve, a sizing cursor, and an orbit of 50 skills
    quant() {
      seed = 41; const n = 18, K = []; let p = 0;
      for (let i = 0; i < n; i++) { const o = p, c = o + (sr() - 0.42) * 0.5; K.push({ o, c, h: Math.max(o, c) + sr() * 0.22, l: Math.min(o, c) - sr() * 0.22 }); p = c; }
      const vals = K.flatMap((k) => [k.h, k.l]), mn = Math.min(...vals), mx = Math.max(...vals);
      const Y = (v) => -1.05 + ((v - mn) / (mx - mn)) * 1.9, X = (i) => -1.9 + i * (3.8 / (n - 1));
      return { rx: 0.28, draw(d, t) {
        for (let k = -2; k <= 2; k++) d.line([-2.1, -1.25, k * 0.4], [2.1, -1.25, k * 0.4], ST, 0.08);
        K.forEach((k, i) => {
          const col = k.c >= k.o ? RD : AM, x = X(i), w = 0.065, y0 = Y(Math.min(k.o, k.c)), y1 = Y(Math.max(k.o, k.c)) + 0.02;
          d.line([x, Y(k.l), 0], [x, Y(k.h), 0], col, 0.55);
          d.poly([[x - w, y0, -w], [x + w, y0, -w], [x + w, y1, -w], [x - w, y1, -w]], col, 0.85, 1, true);
          d.poly([[x - w, y0, w], [x + w, y0, w], [x + w, y1, w], [x - w, y1, w]], col, 0.35, 1, true);
        });
        d.poly(K.map((k, i) => [X(i), Y(k.c) + 0.38 + Math.sin(i * 0.7 + t) * 0.03, -0.6]), VI, 0.85, 1.3);
        const si = Math.floor((t * 1.6) % n), k = K[si];
        d.line([X(si), -1.25, 0], [X(si), 1.15, 0], WH, 0.22); d.dot([X(si), Y(k.c), 0], WH, 1, 2.6);
        d.text([X(si), Y(k.h) + 0.08, 0], `size ${1 + (si % 4)} lot · R ${(1.2 + (si % 5) * 0.4).toFixed(1)}`, AM, 0.95);
        const hot = Math.floor(t * 3) % 50;
        for (let i = 0; i < 50; i++) { const a = (i / 50) * Math.PI * 2 + t * 0.15; d.dot([Math.cos(a) * 2.3, 1.42 + Math.sin(a * 3 + t) * 0.05, Math.sin(a) * 2.3], i === hot ? RD : ST, i === hot ? 1 : 0.5, i === hot ? 2.8 : 1.2); }
        d.text([0, 1.65, 0], '50 SKILLS · INDIA + US', ST, 0.75);
      } };
    },

    // PCS: wealth data rendered as a city of financial towers
    city() {
      seed = 11; const T = [];
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (sr() < 0.2) continue; T.push({ x: i * 0.62, z: j * 0.62, w: 0.2 + sr() * 0.07, h: 0.35 + Math.pow(sr(), 1.5) * 2.3, hot: sr() < 0.2 }); }
      return { rx: 0.42, draw(d, t) {
        const g = -1.15;
        for (let k = -4; k <= 4; k++) { d.line([k * 0.4, g, -1.6], [k * 0.4, g, 1.6], ST, 0.07); d.line([-1.6, g, k * 0.4], [1.6, g, k * 0.4], ST, 0.07); }
        T.forEach((o) => {
          const c = [[o.x - o.w, o.z - o.w], [o.x + o.w, o.z - o.w], [o.x + o.w, o.z + o.w], [o.x - o.w, o.z + o.w]], y1 = g + o.h, col = o.hot ? RD : ST, al = o.hot ? 0.8 : 0.38;
          for (let y = g + 0.16; y < y1; y += 0.16) d.poly(c.map(([x, z]) => [x, y, z]), col, al * 0.16, 1, true);
          d.poly(c.map(([x, z]) => [x, y1, z]), col, al, 1, true);
          c.forEach(([x, z]) => d.line([x, g, z], [x, y1, z], col, al * 0.7));
          if (o.hot) { d.dot([o.x, g + (((t * 0.45 + o.x) % 1) + 1) % 1 * o.h, o.z], RD, 0.95, 2.2); d.line([o.x, y1, o.z], [o.x, y1 + 0.45, o.z], RD, 0.5); }
        });
        const sy = g + ((t * 0.22) % 1) * 2.9, s = 1.65;
        d.poly([[-s, sy, -s], [s, sy, -s], [s, sy, s], [-s, sy, s]], RD, 0.16, 1, true);
      } };
    },

    // AskMyRepo: a repo tree, a query lighting a path to a cited file:line, call-graph cross-links
    tree() {
      seed = 23; const N = [{ p: [0, 1.35, 0], par: -1, a: 0 }];
      const kids = (par, n, y, r, sp) => Array.from({ length: n }, (_, i) => { const a = N[par].a + (i - (n - 1) / 2) * sp; N.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], par, a }); return N.length - 1; });
      const l1 = [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2; N.push({ p: [Math.cos(a) * 0.75, 0.45, Math.sin(a) * 0.75], par: 0, a }); return N.length - 1; });
      const l2 = l1.flatMap((id) => kids(id, 3, -0.4, 1.45, 0.5)), l3 = l2.flatMap((id) => kids(id, 2, -1.25, 1.95, 0.17));
      const cross = Array.from({ length: 9 }, () => [l2[(sr() * l2.length) | 0], l3[(sr() * l3.length) | 0]]);
      let leaf = l3[5], t0 = -9, ln = 42; const files = ['search', 'graph', 'embed', 'chunk', 'index', 'views'];
      return { rx: 0.18, draw(d, t, ctx) {
        if (t - t0 > 2.4) { t0 = t; leaf = l3[(Math.random() * l3.length) | 0]; ln = 10 + ((Math.random() * 400) | 0); }
        const path = []; for (let c = leaf; c >= 0; c = N[c].par) path.unshift(c); const on = new Set(path);
        N.forEach((n, i) => { if (n.par >= 0) d.line(N[n.par].p, n.p, on.has(i) ? RD : ST, on.has(i) ? 0.85 : 0.22); });
        ctx.setLineDash([2, 4]); cross.forEach(([a, b]) => d.line(N[a].p, N[b].p, VI, 0.35)); ctx.setLineDash([]);
        N.forEach((n, i) => d.dot(n.p, on.has(i) ? RD : ST, on.has(i) ? 1 : 0.6, on.has(i) ? 2.6 : 1.5));
        const pr = Math.min(1, (t - t0) / 1.1) * (path.length - 1), si = Math.min(path.length - 2, Math.floor(pr));
        d.dot(lerp3(N[path[si]].p, N[path[si + 1]].p, pr - si), WH, 1, 3);
        d.text(N[leaf].p, `${files[leaf % 6]}.py:${ln}`, AM, 0.95); d.text(N[0].p, 'query()', ST, 0.75);
      } };
    },

    // RedTeamCrucible: four agents on a tetrahedron trading attacks inside a bounded arena
    crucible() {
      const V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => v.map((x) => x * 0.95));
      const L = ['ATTACKER', 'DEFENDER', 'JUDGE', 'HARDENER'], seq = [[0, 1], [1, 0], [0, 2], [1, 2], [0, 1], [1, 0], [2, 0], [2, 1], [2, 3], [3, 3]];
      const arc = (a, b) => { const m = lerp3(a, b, 0.5).map((x) => x * 1.6); return Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t; return [0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * m[k] + t * t * b[k]); }); };
      return { rx: 0.25, draw(d, t, ctx, w) {
        [0.3, -0.5, 1.1].forEach((tilt, k) => d.poly(circle(1.75, 0).map(([x, y, z]) => [x, z * Math.sin(tilt) + y, z * Math.cos(tilt)]), ST, 0.08 + k * 0.02));
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) d.line(V[i], V[j], ST, 0.18);
        const step = Math.floor(t / 0.7) % seq.length, ph = (t / 0.7) % 1, [a, b] = seq[step];
        if (a !== b) { const pts = arc(V[a], V[b]); d.poly(pts.slice(0, Math.max(2, Math.ceil(ph * 17))), RD, 0.85, 1.4); d.dot(pts[Math.min(16, Math.floor(ph * 16))], WH, 1, 2.8); }
        const pulse = 1 + Math.sin(t * 4) * 0.15; d.dot([0, 0, 0], RD, 0.6, 3.5 * pulse); d.poly(circle(0.22 * pulse, 0, 24), RD, 0.4);
        V.forEach((v, i) => { const hot = i === a || i === b; d.dot(v, hot ? RD : ST, 1, hot ? 3.4 : 2.2); d.text(v, L[i], hot ? RD : ST, hot ? 0.95 : 0.6); });
        ctx.fillStyle = rgba(ST, 0.7); ctx.fillText(`ROUND ${Math.min(3, 1 + Math.floor(step / 3))}/3`, 14, 44);
      } };
    },

    // Primus-Attention: stacked transformer layers with live attention weights between tokens
    layers() {
      const tok = ['the', 'model', 'reads', 'every', 'token', 'in', 'its', 'context'], n = tok.length, Ls = [-1.2, -0.4, 0.4, 1.2];
      const W = Ls.slice(1).map(() => Array.from({ length: n }, () => Array(n).fill(1 / n))); let tgt = W.map((m) => m.map((r) => r.slice())), t0 = -9, q = 0;
      const resample = () => { q = (Math.random() * n) | 0; tgt = W.map(() => Array.from({ length: n }, (_, i) => { const l = Array.from({ length: n }, (_, j) => -Math.abs(i - j) / (0.6 + Math.random() * 2) + Math.random() * 1.2), m = Math.max(...l), e = l.map((v) => Math.exp(v - m)), s = e.reduce((x, y) => x + y); return e.map((v) => v / s); })); };
      const X = (i) => -1.6 + i * (3.2 / (n - 1));
      return { rx: 0.3, draw(d, t) {
        if (t - t0 > 1.8) { t0 = t; resample(); }
        W.forEach((m, k) => m.forEach((r, i) => r.forEach((v, j) => { r[j] += (tgt[k][i][j] - v) * 0.06; })));
        Ls.forEach((y, k) => { d.poly([[-1.9, y, -0.45], [1.9, y, -0.45], [1.9, y, 0.45], [-1.9, y, 0.45]], ST, 0.22, 1, true); d.text([1.9, y, -0.45], 'L' + (k + 1), ST, 0.55); });
        W.forEach((m, k) => m.forEach((r, i) => r.forEach((v, j) => { if (v > 0.1) d.line([X(j), Ls[k], 0], [X(i), Ls[k + 1], 0], i === q ? RD : ST, Math.min(0.9, v * (i === q ? 1.6 : 0.9))); })));
        Ls.forEach((y) => tok.forEach((_, i) => d.dot([X(i), y, 0], ST, 0.8, 1.6)));
        tok.forEach((s, i) => { if (i % 2 === 0) d.text([X(i), Ls[0] - 0.25, 0], s, ST, 0.55); });
        d.dot([X(q), Ls[3], 0], RD, 1, 3);
      } };
    },

    // RDCF Engine: sensitivity surface over WACC × growth, with the implied point tracking across it
    surface() {
      const n = 15, S = 1.6, f = (x, z) => 0.55 * Math.sin(x * 1.25 + 0.6) * Math.cos(z * 1.05) + 0.22 * x - 0.15 * z;
      const g = (i) => -S + i * (2 * S / (n - 1));
      return { rx: 0.5, draw(d, t) {
        for (let i = 0; i < n; i++) {
          d.poly(Array.from({ length: n }, (_, j) => [g(i), f(g(i), g(j)) - 0.3, g(j)]), ST, 0.3);
          d.poly(Array.from({ length: n }, (_, j) => [g(j), f(g(j), g(i)) - 0.3, g(i)]), ST, 0.3);
        }
        d.poly([[-S, -1.3, -S], [S, -1.3, -S], [S, -1.3, S], [-S, -1.3, S]], ST, 0.15, 1, true);
        const mx = Math.sin(t * 0.5) * 1.2, mz = Math.cos(t * 0.37) * 1.2, my = f(mx, mz) - 0.3;
        d.poly(Array.from({ length: n }, (_, j) => [mx, f(mx, g(j)) - 0.3, g(j)]), RD, 0.8, 1.3);
        d.poly(Array.from({ length: n }, (_, j) => [g(j), f(g(j), mz) - 0.3, mz]), VI, 0.7);
        d.line([mx, my, mz], [mx, -1.3, mz], RD, 0.5); d.dot([mx, my, mz], WH, 1, 3); d.dot([mx, -1.3, mz], RD, 0.8, 2);
        d.text([mx, my, mz], `g ${(6 + mx * 3).toFixed(1)}% · wacc ${(10 + mz * 1.5).toFixed(1)}%`, AM, 0.95);
        d.text([S, -1.3, -S], 'WACC', ST, 0.55); d.text([-S, -1.3, S], 'GROWTH', ST, 0.55);
      } };
    },

    // CorpDNA: a corporate double helix scanned across five due-diligence dimensions
    helix() {
      const dims = ['BUSINESS', 'FINANCIALS', 'MANAGEMENT', 'MOAT', 'RISK'], ys = [-1.3, -0.65, 0, 0.65, 1.3];
      const strand = (o) => Array.from({ length: 90 }, (_, i) => { const y = -1.6 + i / 89 * 3.2, a = y * 2.4 + o; return [Math.cos(a) * 0.7, y, Math.sin(a) * 0.7]; });
      const s1 = strand(0), s2 = strand(Math.PI);
      return { rx: 0.15, draw(d, t) {
        const sy = -1.6 + ((t * 0.3) % 1) * 3.2;
        d.poly(s1, ST, 0.55, 1.2); d.poly(s2, ST, 0.55, 1.2);
        for (let i = 0; i < 90; i += 5) { const near = Math.abs(s1[i][1] - sy) < 0.2; d.line(s1[i], s2[i], near ? RD : ST, near ? 0.9 : 0.2); }
        ys.forEach((y, k) => { const hot = Math.abs(y - sy) < 0.25; d.poly(circle(1.25, y, 64), hot ? RD : ST, hot ? 0.7 : 0.14); d.text([1.25, y, 0], dims[k], hot ? RD : ST, hot ? 0.95 : 0.5); });
        d.poly(circle(1.5, sy, 64), VI, 0.4);
      } };
    },
  };

  const items = [...document.querySelectorAll('canvas[data-scene]')].map((cv) => {
    const sc = SCENES[cv.dataset.scene](), card = cv.closest('.pc') || cv.parentElement;
    const it = { cv, ctx: cv.getContext('2d'), sc, vis: false, mx: 0, tmx: 0, w: 0, h: 0 };
    card.addEventListener('pointermove', (e) => { const r = card.getBoundingClientRect(); it.tmx = (e.clientX - r.left) / r.width - 0.5; });
    card.addEventListener('pointerleave', () => (it.tmx = 0));
    return it;
  });
  const fit = (it) => { const dpr = Math.min(devicePixelRatio || 1, 2), r = it.cv.getBoundingClientRect(); it.w = r.width; it.h = r.height; it.cv.width = Math.max(1, r.width * dpr); it.cv.height = Math.max(1, r.height * dpr); it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const ro = new ResizeObserver((es) => es.forEach((e) => { const it = items.find((i) => i.cv === e.target); if (it) fit(it); }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { const it = items.find((i) => i.cv === e.target); if (it) it.vis = e.isIntersecting; }));
  items.forEach((it) => { fit(it); ro.observe(it.cv); io.observe(it.cv); });

  const t0 = performance.now();
  let lastDraw = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastDraw < 15) return;
    lastDraw = now;
    const t = RM ? 4 : (now - t0) / 1000;
    items.forEach((it) => {
      if (!it.vis || !it.w) return;
      it.mx += (it.tmx - it.mx) * 0.06;
      const { ctx, w, h, sc } = it;
      ctx.clearRect(0, 0, w, h); ctx.font = '9px "Geist Mono", monospace'; ctx.lineCap = 'round';
      const P = cam(w, h, t * 0.22 + it.mx * 1.4, sc.rx);
      sc.draw(mk(ctx, P), t, ctx, w, h);
    });
  }
  requestAnimationFrame(frame);
})();
