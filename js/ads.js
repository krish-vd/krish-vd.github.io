// Times Square ad creative, drawn to canvases and used as textures on the city's screens.
// Landscape (16:9) and portrait (9:16) atlases plus a news-ticker strip, all about Krish's work.
export function makeAds(THREE, renderer) {
  const LW = 512, LH = 288, LC = 4, LR = 4;      // landscape cells
  const PW = 288, PH = 512, PCOLS = 6;           // portrait cells
  const SANS = 'Geist, "Helvetica Neue", Arial, sans-serif', MONO = '"Geist Mono", Menlo, monospace';

  const LAND = [
    { tag: '★ FLAGSHIP · OPEN SOURCE', title: 'CLAUDE QUANT SKILLS', sub: '50 evidence-first Claude skills · India + US markets', foot: 'github.com/krish-vd/claude-quant-skills', a: '#031a2e', b: '#0b6ea8', acc: '#7df1ff', deco: 'candles' },
    { tag: 'NOW · SWIMLANE · REMOTE (US)', title: 'KRISH DESAI', sub: 'Applied AI Engineer', foot: 'Agentic AI for Turbine, the AI SOC platform', a: '#0a0a12', b: '#2a1f5c', acc: '#c3b6ff', deco: 'rings' },
    { tag: 'PROJECT · SEMANTIC SEARCH', title: 'ASKMYREPO', sub: 'Ask any codebase. Every answer cites file:line.', foot: 'tree-sitter · pgvector · Ollama · zero API calls', a: '#06210f', b: '#0f7a4a', acc: '#7dffb8', deco: 'tree' },
    { tag: 'PROJECT · MULTI-AGENT', title: 'REDTEAMCRUCIBLE', sub: 'Attack. Defend. Judge. Harden.', foot: 'Native Claude Code subagents · no API key', a: '#2a0606', b: '#a3122b', acc: '#ffb3b3', deco: 'diamond' },
    { tag: 'RESEARCH · DEEP LEARNING', title: 'PRIMUS-ATTENTION', sub: 'A transformer built from first principles', foot: 'Attention · LayerNorm · BPE — all from scratch in PyTorch', a: '#140a2e', b: '#5b3fd1', acc: '#d9d0ff', deco: 'grid' },
    { tag: 'PROJECT · QUANT FINANCE', title: 'RDCF ENGINE', sub: 'What is the market really pricing in?', foot: 'Reverse DCF · CAPM WACC · 14-section IC memo', a: '#2b1a03', b: '#b8780e', acc: '#ffd394', deco: 'curve' },
    { tag: 'PROJECT · CORPORATE INTEL', title: 'CORPDNA', sub: 'A five-dimension due-diligence X-ray', foot: 'Business · financials · management · moat · risk', a: '#03222a', b: '#0d8a8a', acc: '#9ff5f0', deco: 'helix' },
    { tag: 'RESEARCH · BRIN & PAGE, 1998', title: 'PAGERANK', sub: 'Reimplemented from the original paper', foot: 'Power iteration · damping 0.85 · stationary distribution', a: '#0b1430', b: '#2457c5', acc: '#a8c4ff', deco: 'graph' },
    { tag: 'ACCOLADES · VERIFIED', title: '8 CERTIFICATIONS', sub: 'London Business School · Microsoft · Stanford', foot: 'DeepLearning.AI · J.P. Morgan · Duke · UC San Diego · CFI', a: '#1c1405', b: '#8a6a12', acc: '#ffe7a3', deco: 'stars' },
    { tag: 'EXPERIENCE · BDO INDIA', title: 'PCS PLATFORM', sub: 'Enterprise wealth platform for HNIs', foot: 'Django · Elasticsearch · Celery · Azure · ML', a: '#071a24', b: '#1a5d7a', acc: '#a9e4ff', deco: 'bars' },
    { tag: 'SWIMLANE TURBINE', title: 'AI SOC', sub: 'Agentic AI meets deterministic security automation', foot: 'Investigate · route · respond — explainable and auditable', a: '#05121e', b: '#0e4d74', acc: '#7df1ff', deco: 'shield' },
    { tag: 'OPEN TO AI · SOFTWARE · QUANT ROLES', title: "LET'S BUILD", sub: 'something real.', foot: 'kvdesai2002@gmail.com · github.com/krish-vd', a: '#120818', b: '#7a1e6a', acc: '#ffc0f0', deco: 'rings' },
    { tag: 'AGENTS · MCP · CLAUDE CODE', title: 'AGENTIC SYSTEMS', sub: 'Multi-step reasoning, tool use, real outcomes', foot: 'Claude API · Claude Code · Model Context Protocol', a: '#06101f', b: '#3b2fa8', acc: '#b9b0ff', deco: 'graph' },
    { tag: 'BUILT IN INDIA · SHIPPED WORLDWIDE', title: 'FIRST PRINCIPLES', sub: 'Real, working code over theory alone', foot: 'krish-vd.github.io', a: '#0d0d0d', b: '#3a3a3a', acc: '#ffffff', deco: 'grid' },
  ];
  const PORT = [
    { tag: 'FLAGSHIP', big: '50', title: 'CLAUDE QUANT SKILLS', sub: 'India + US markets', a: '#031a2e', b: '#0b6ea8', acc: '#7df1ff' },
    { tag: 'APPLIED AI ENGINEER', big: 'KD', title: 'KRISH DESAI', sub: 'Swimlane · Turbine AI SOC', a: '#0a0a12', b: '#3a2a7c', acc: '#c3b6ff' },
    { tag: 'RESEARCH', big: 'QKV', title: 'PRIMUS-ATTENTION', sub: 'Transformers from scratch', a: '#140a2e', b: '#5b3fd1', acc: '#d9d0ff' },
    { tag: 'ACCOLADES', big: '8', title: 'CERTIFICATIONS', sub: 'LBS · Microsoft · Stanford', a: '#1c1405', b: '#8a6a12', acc: '#ffe7a3' },
    { tag: 'MULTI-AGENT', big: '4', title: 'AGENTS, ONE VERDICT', sub: 'RedTeamCrucible', a: '#2a0606', b: '#a3122b', acc: '#ffb3b3' },
    { tag: 'QUANT', big: 'DCF', title: 'RDCF ENGINE', sub: 'Reverse-engineer the price', a: '#2b1a03', b: '#b8780e', acc: '#ffd394' },
  ];
  const TICKER = [
    'KRISH DESAI JOINS SWIMLANE AS APPLIED AI ENGINEER',
    'CLAUDE QUANT SKILLS SHIPS 50 EVIDENCE-FIRST SKILLS FOR INDIAN AND US MARKETS',
    'ASKMYREPO: LOCAL-FIRST CODE SEARCH WITH FILE:LINE CITATIONS',
    'PRIMUS-ATTENTION BUILDS A TRANSFORMER FROM FIRST PRINCIPLES',
    'REDTEAMCRUCIBLE: ATTACK · DEFEND · JUDGE · HARDEN',
    'RDCF ENGINE ASKS WHAT THE MARKET IS REALLY PRICING IN',
    '8 VERIFIED CERTIFICATIONS INCLUDING LONDON BUSINESS SCHOOL AND STANFORD',
    "LET'S BUILD SOMETHING REAL — KVDESAI2002@GMAIL.COM",
  ];

  const fit = (ctx, text, weight, maxW, maxPx, family = SANS) => {
    let px = maxPx; ctx.font = `${weight} ${px}px ${family}`;
    while (ctx.measureText(text).width > maxW && px > 8) { px -= 1; ctx.font = `${weight} ${px}px ${family}`; }
    return px;
  };

  function deco(ctx, kind, x, y, w, h, acc) {
    ctx.save(); ctx.strokeStyle = acc; ctx.fillStyle = acc; ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
    const cx = x + w * 0.8, cy = y + h * 0.42;
    if (kind === 'rings') for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(cx, cy, i * 22, 0, 7); ctx.stroke(); }
    if (kind === 'candles') for (let i = 0; i < 12; i++) { const bx = x + w * 0.55 + i * 17, hh = 20 + ((i * 37) % 60), by = y + h * 0.55 - ((i * 13) % 40); ctx.fillRect(bx, by - hh, 8, hh); ctx.fillRect(bx + 3.5, by - hh - 10, 1, hh + 20); }
    if (kind === 'tree') { const pts = [[0, 0], [-40, 40], [40, 40], [-60, 80], [-20, 80], [20, 80], [60, 80]]; [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(cx + pts[a][0], y + 40 + pts[a][1]); ctx.lineTo(cx + pts[b][0], y + 40 + pts[b][1]); ctx.stroke(); }); pts.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(cx + px, y + 40 + py, 5, 0, 7); ctx.fill(); }); }
    if (kind === 'diamond') { [[0, -60], [52, 0], [0, 60], [-52, 0]].forEach((p, i, a) => { const q = a[(i + 1) % 4]; ctx.beginPath(); ctx.moveTo(cx + p[0], cy + p[1]); ctx.lineTo(cx + q[0], cy + q[1]); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + p[0], cy + p[1]); ctx.stroke(); }); }
    if (kind === 'grid') for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { ctx.globalAlpha = 0.08 + ((i * 7 + j * 3) % 9) / 22; ctx.fillRect(x + w * 0.6 + i * 18, y + 30 + j * 18, 14, 14); }
    if (kind === 'curve') { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const px = x + w * 0.52 + i * 5.5, py = cy + 40 - Math.pow(i / 40, 2.2) * 110 + Math.sin(i) * 3; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.lineWidth = 3; ctx.stroke(); }
    if (kind === 'helix') for (let i = 0; i < 26; i++) { const t = i / 25 * Math.PI * 3, px = x + w * 0.58 + i * 7.5; ctx.beginPath(); ctx.arc(px, cy + Math.sin(t) * 40, 3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(px, cy - Math.sin(t) * 40, 3, 0, 7); ctx.fill(); if (i % 3 === 0) { ctx.beginPath(); ctx.moveTo(px, cy + Math.sin(t) * 40); ctx.lineTo(px, cy - Math.sin(t) * 40); ctx.stroke(); } }
    if (kind === 'graph') { const P = [[0, -50], [50, -10], [30, 45], [-35, 40], [-50, -15], [0, 5]]; P.forEach((a, i) => P.forEach((b, j) => { if (j > i && (i + j) % 2) { ctx.beginPath(); ctx.moveTo(cx + a[0], cy + a[1]); ctx.lineTo(cx + b[0], cy + b[1]); ctx.stroke(); } })); P.forEach(([px, py], i) => { ctx.beginPath(); ctx.arc(cx + px, cy + py, 4 + i * 1.5, 0, 7); ctx.fill(); }); }
    if (kind === 'stars') for (let i = 0; i < 8; i++) { const sx = x + w * 0.56 + (i % 4) * 46, sy = y + 60 + Math.floor(i / 4) * 60; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 16, a = k / 10 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
    if (kind === 'bars') for (let i = 0; i < 9; i++) { const bh = 20 + ((i * 29) % 90); ctx.fillRect(x + w * 0.58 + i * 22, y + h * 0.62 - bh, 14, bh); }
    if (kind === 'shield') { ctx.beginPath(); ctx.moveTo(cx, cy - 62); ctx.lineTo(cx + 50, cy - 40); ctx.lineTo(cx + 44, cy + 20); ctx.lineTo(cx, cy + 62); ctx.lineTo(cx - 44, cy + 20); ctx.lineTo(cx - 50, cy - 40); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 4, cy + 18); ctx.lineTo(cx + 24, cy - 16); ctx.lineWidth = 5; ctx.stroke(); }
    ctx.restore();
  }

  function landAd(ctx, ad, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, ad.a); g.addColorStop(1, ad.b);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const r = ctx.createRadialGradient(x + w * 0.85, y + h * 0.2, 4, x + w * 0.85, y + h * 0.2, w * 0.6);
    r.addColorStop(0, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.fillRect(x, y, w, h);
    deco(ctx, ad.deco, x, y, w, h, ad.acc);
    const pad = 26;
    ctx.fillStyle = ad.acc; ctx.font = `500 13px ${MONO}`; ctx.fillText(ad.tag, x + pad, y + 34);
    ctx.fillRect(x + pad, y + 44, 34, 3);
    ctx.fillStyle = '#ffffff'; fit(ctx, ad.title, 800, w * 0.86, 64); ctx.fillText(ad.title, x + pad, y + h * 0.56);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; fit(ctx, ad.sub, 500, w * 0.86, 22); ctx.fillText(ad.sub, x + pad, y + h * 0.56 + 34);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x, y + h - 38, w, 38);
    ctx.fillStyle = ad.acc; fit(ctx, ad.foot, 500, w - pad * 2, 13, MONO); ctx.fillText(ad.foot, x + pad, y + h - 14);
  }
  function portAd(ctx, ad, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, ad.b); g.addColorStop(1, ad.a);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.globalAlpha = 0.18; ctx.strokeStyle = ad.acc; for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.36, i * 22, 0, 7); ctx.stroke(); } ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = ad.acc; ctx.font = `500 12px ${MONO}`; ctx.fillText(ad.tag, x + w / 2, y + 38);
    ctx.fillStyle = '#ffffff'; fit(ctx, ad.big, 800, w * 0.86, 150); ctx.fillText(ad.big, x + w / 2, y + h * 0.44);
    fit(ctx, ad.title, 700, w * 0.86, 28); ctx.fillText(ad.title, x + w / 2, y + h * 0.66);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; fit(ctx, ad.sub, 500, w * 0.86, 17); ctx.fillText(ad.sub, x + w / 2, y + h * 0.66 + 30);
    ctx.fillStyle = ad.acc; ctx.fillRect(x + w / 2 - 22, y + h - 40, 44, 3);
    ctx.textAlign = 'left';
  }

  const RES = 1.5;   // draw at 1.5x for crisp type on big screens
  const land = document.createElement('canvas'); land.width = LW * LC * RES; land.height = LH * LR * RES;
  const port = document.createElement('canvas'); port.width = PW * PCOLS * RES; port.height = PH * RES;
  const tick = document.createElement('canvas'); tick.width = 4096; tick.height = 64;

  function draw() {
    const lc = land.getContext('2d'); lc.setTransform(RES, 0, 0, RES, 0, 0);
    LAND.forEach((ad, i) => landAd(lc, ad, (i % LC) * LW, Math.floor(i / LC) * LH, LW, LH));
    for (let i = LAND.length; i < LC * LR; i++) landAd(lc, LAND[i % LAND.length], (i % LC) * LW, Math.floor(i / LC) * LH, LW, LH);
    const pc = port.getContext('2d'); pc.setTransform(RES, 0, 0, RES, 0, 0);
    PORT.forEach((ad, i) => portAd(pc, ad, i * PW, 0, PW, PH));
    const tc = tick.getContext('2d');
    tc.fillStyle = '#050505'; tc.fillRect(0, 0, tick.width, tick.height);
    const line = TICKER.join('   ◆   ') + '   ◆   ';
    let px = 40; tc.font = `700 ${px}px ${SANS}`;
    while (tc.measureText(line).width > tick.width - 20 && px > 14) { px -= 1; tc.font = `700 ${px}px ${SANS}`; }
    tc.textBaseline = 'middle';
    const cols = ['#ffb347', '#f4f7ff', '#7fe8ff', '#ffb347', '#ff6a5a', '#f4f7ff'];
    let x = 10;
    TICKER.forEach((h, i) => {
      tc.fillStyle = cols[i % cols.length]; tc.fillText(h, x, 34); x += tc.measureText(h).width;
      tc.fillStyle = '#ffcf4a'; tc.fillText('   ◆   ', x, 34); x += tc.measureText('   ◆   ').width;
    });
    [L, P, T].forEach((t) => (t.needsUpdate = true));
  }

  const mk = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
  };
  const L = mk(land), P = mk(port), T = mk(tick);
  T.wrapS = THREE.RepeatWrapping;
  draw();
  if (document.fonts) Promise.all([document.fonts.load(`800 64px Geist`), document.fonts.load(`500 13px "Geist Mono"`)]).then(draw).catch(() => {});

  return { land: L, port: P, ticker: T, NL: LAND.length, NP: PORT.length, LC, LR, PCOLS };
}
