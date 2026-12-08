// Neural core: a particle system that morphs between 9 shapes as the page scrolls.
// main.js writes the targets into window.CORE; this file only renders.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildCity } from './city.js?v=20261208i';
import { buildTower } from './tower.js?v=20261208i';

const S = (window.CORE = window.CORE || { target: 0, x: 0, dim: 1, s: 1, mx: 0, my: 0 });
const canvas = document.getElementById('core');
const mobile = matchMedia('(max-width: 900px)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = mobile ? 1800 : 3200;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-gl');
  throw e;
}
const PR_MAX = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.6);
let PR = PR_MAX;
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x04060b, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
// portrait phones get a wider lens so the avenue and its screens stay in frame
const lens = () => { const a = innerWidth / innerHeight; return a < 1 ? Math.min(62, 40 / Math.sqrt(a)) : 40; };
const camera = new THREE.PerspectiveCamera(lens(), innerWidth / innerHeight, 0.025, 260);
camera.rotation.order = 'YXZ';
camera.position.set(0, 32, 34);
scene.add(camera);
const city = buildCity(THREE, scene, { mobile, renderer });
const cityObjs = scene.children.filter((o) => o !== camera);
const tower = buildTower(THREE, { mobile });
const TO = new THREE.Vector3(0, 0.006, -57.3), TS = 1 / 21.333;   // lifted a hair so its floors never fight the street   // the interior fills One Times Square
tower.setOrigin(TO, TS); tower.group.visible = false; scene.add(tower.group);

// ---------- shape generators ----------
const rnd = Math.random;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const onSphere = (r) => { const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [r * s * Math.cos(t), r * u, r * s * Math.sin(t)]; };
const rotX = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];
const rotY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
const rotZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
const ring = (R, th) => { const a = rnd() * Math.PI * 2; return [Math.cos(a) * R + gauss() * th, gauss() * th, Math.sin(a) * R + gauss() * th]; };

function sphere(i) {
  if (i % 4 === 0) { const r = Math.cbrt(rnd()) * 1.0; return onSphere(r); }
  // fibonacci surface for an even, engineered look
  const k = i + 0.5, phi = Math.acos(1 - 2 * k / N), th = Math.PI * (1 + Math.sqrt(5)) * k;
  const r = 1.6 + gauss() * 0.012;
  return [r * Math.cos(th) * Math.sin(phi), r * Math.cos(phi), r * Math.sin(th) * Math.sin(phi)];
}

const LAYERS = [5, 8, 10, 8, 5];
const nodes = LAYERS.map((n, li) => Array.from({ length: n }, (_, j) => [-2.6 + li * 1.3, (j - (n - 1) / 2) * 0.42, (rnd() - 0.5) * 0.5]));
function net() {
  if (rnd() < 0.38) { const L = nodes[(rnd() * nodes.length) | 0]; const n = L[(rnd() * L.length) | 0]; return [n[0] + gauss() * 0.045, n[1] + gauss() * 0.045, n[2] + gauss() * 0.045]; }
  const l = (rnd() * (nodes.length - 1)) | 0; const a = nodes[l][(rnd() * nodes[l].length) | 0], b = nodes[l + 1][(rnd() * nodes[l + 1].length) | 0], t = rnd();
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + gauss() * 0.006, a[2] + (b[2] - a[2]) * t];
}

function shield() {
  const r = rnd();
  if (r < 0.15) return onSphere(Math.cbrt(rnd()) * 0.42);
  if (r < 0.42) return rotX(ring(1.75, 0.025), 1.2);
  if (r < 0.66) return rotZ(rotX(ring(1.45, 0.025), 0.3), 0.9);
  if (r < 0.86) return rotZ(rotX(ring(1.15, 0.025), -0.5), -0.7);
  // hexagonal plate
  const a = ((rnd() * 6) | 0) * Math.PI / 3, b = a + Math.PI / 3, t = rnd(), R = 2.05;
  return rotX([Math.cos(a) * R * (1 - t) + Math.cos(b) * R * t, Math.sin(a) * R * (1 - t) + Math.sin(b) * R * t, gauss() * 0.02], 0.25);
}

const TW = [];
for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (Math.random() < 0.22) continue; const c = Math.hypot(i, j); TW.push([i * 0.58, j * 0.58, 0.16, 0.35 + Math.pow(Math.random(), 1.6) * (2.9 - c * 0.35)]); }
function skyline() {
  const g = -1.35;
  if (rnd() < 0.2) { const q = Math.round(((rnd() * 2 - 1) * 3.4) / 0.29) * 0.29, v = (rnd() * 2 - 1) * 3.4; return rotX(rnd() < 0.5 ? [q, g, v] : [v, g, q], 0.42); }
  const [x, z, w, h] = TW[(rnd() * TW.length) | 0]; let p;
  if (rnd() < 0.42) { const c = [[-w, -w], [w, -w], [w, w], [-w, w]][(rnd() * 4) | 0]; p = [x + c[0], g + rnd() * h, z + c[1]]; }
  else { const fy = g + Math.round((rnd() * h) / 0.15) * 0.15, s = (rnd() * 2 - 1) * w, sd = (rnd() * 4) | 0; p = sd === 0 ? [x + s, fy, z - w] : sd === 1 ? [x + w, fy, z + s] : sd === 2 ? [x + s, fy, z + w] : [x - w, fy, z + s]; }
  return rotX(p, 0.42);
}

const AG = [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2 + 0.4; return [Math.cos(a) * 1.8, (k % 2 ? 0.45 : -0.45), Math.sin(a) * 1.8]; });
function agents() {
  const r = rnd();
  if (r < 0.14) return onSphere(Math.cbrt(rnd()) * 0.36);
  if (r < 0.62) { const c = AG[(rnd() * 4) | 0]; const p = onSphere(0.3 + gauss() * 0.02); return [c[0] + p[0], c[1] + p[1], c[2] + p[2]]; }
  if (r < 0.82) { const a = rnd() * Math.PI * 2; return [Math.cos(a) * 1.8 + gauss() * 0.01, Math.sin(a * 2) * 0.45, Math.sin(a) * 1.8 + gauss() * 0.01]; }
  const c = AG[(rnd() * 4) | 0], t = rnd(); return [c[0] * t, c[1] * t, c[2] * t];
}

function helix() {
  const y = (rnd() * 2 - 1) * 2.4;
  if (rnd() < 0.72) { const s = rnd() < 0.5 ? 0 : Math.PI; const a = y * 2.1 + s; return [Math.cos(a) * 0.9 + gauss() * 0.03, y, Math.sin(a) * 0.9 + gauss() * 0.03]; }
  const yy = Math.round(y / 0.22) * 0.22, a = yy * 2.1, t = rnd() * 2 - 1;
  return [Math.cos(a) * 0.9 * t, yy, Math.sin(a) * 0.9 * t];
}

function lattice() {
  const q = [-1.35, -0.675, 0, 0.675, 1.35], c = () => q[(rnd() * 5) | 0], ax = (rnd() * 3) | 0, v = (rnd() * 2 - 1) * 1.35;
  const p = ax === 0 ? [v, c(), c()] : ax === 1 ? [c(), v, c()] : [c(), c(), v];
  return rotX(rotY(p, 0.6), 0.45);
}

function wave() {
  const x = (rnd() * 2 - 1) * 3.2, z = Math.round(((rnd() * 2 - 1) * 2) / 0.13) * 0.13;
  const y = Math.sin(x * 1.5 + z * 0.8) * 0.32 * Math.cos(z * 1.3) + gauss() * 0.01;
  return rotX([x, y, z], 0.5);
}

function portal() {
  const r = rnd();
  if (r < 0.16) return onSphere(Math.cbrt(rnd()) * 0.5);
  if (r < 0.7) { const a = rnd() * Math.PI * 2, tube = 0.1 + rnd() * 0.08, b = rnd() * Math.PI * 2; const R = 2 + Math.cos(b) * tube; return [Math.cos(a) * R, Math.sin(a) * R, Math.sin(b) * tube]; }
  const a = rnd() * Math.PI * 2, rr = 0.6 + Math.pow(rnd(), 0.6) * 1.3; return [Math.cos(a + rr * 2) * rr, Math.sin(a + rr * 2) * rr, gauss() * 0.03];
}

const GENS = [sphere, net, shield, skyline, agents, helix, lattice, wave, portal];
const geo = new THREE.BufferGeometry();
GENS.forEach((g, k) => {
  const arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const p = g(i); arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2]; }
  geo.setAttribute(k === 0 ? 'position' : 'aP' + k, new THREE.BufferAttribute(arr, 3));
});
const rands = new Float32Array(N); for (let i = 0; i < N; i++) rands[i] = rnd();
geo.setAttribute('aR', new THREE.BufferAttribute(rands, 1));

const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uMorph: { value: 0 }, uSize: { value: mobile ? 16 : 14 }, uPR: { value: PR }, uDim: { value: 1 } },
  vertexShader: /* glsl */`
    uniform float uTime, uMorph, uSize, uPR, uDim;
    attribute vec3 aP1, aP2, aP3, aP4, aP5, aP6, aP7, aP8;
    attribute float aR;
    varying float vA; varying vec3 vC;
    vec3 shp(float i){
      if(i<.5) return position; if(i<1.5) return aP1; if(i<2.5) return aP2; if(i<3.5) return aP3;
      if(i<4.5) return aP4; if(i<5.5) return aP5; if(i<6.5) return aP6; if(i<7.5) return aP7; return aP8;
    }
    void main(){
      float m = clamp(uMorph, 0., 8.);
      float f = min(floor(m), 7.);
      float t = m - f;
      float d = aR * .45;
      float tt = smoothstep(d, d + .55, t);
      vec3 p = mix(shp(f), shp(f + 1.), tt);
      float burst = sin(tt * 3.14159);
      vec3 dir = normalize(vec3(sin(aR*127.1+1.), cos(aR*311.7), sin(aR*74.7+1.3)));
      p += dir * burst * (.5 + aR * 1.6);
      p += normalize(p + 1e-4) * sin(uTime * 1.3 + aR * 6.2831) * .022;
      p.y += sin(uTime * .7 + p.x * 1.6) * .035;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * (.45 + aR * aR * .9) * uPR * (1. + burst * .4) / -mv.z;
      float tw = .55 + .45 * sin(uTime * (1. + aR * 3.) + aR * 40.);
      vA = tw * uDim * .5 * (1. + burst * .25);
      vec3 cy = vec3(.31, .89, 1.), vi = vec3(.6, .52, 1.), am = vec3(1., .71, .36), ice = vec3(.82, .9, 1.);
      float hue = fract(aR * 3.7 + p.y * .08);
      vec3 base = hue < .5 ? mix(cy, vi, hue * 2.) : mix(vi, cy, (hue - .5) * 2.);
      vC = aR > .985 ? vec3(1.) : aR > .93 ? am : mix(base * .75, ice, smoothstep(.75, .93, aR));
    }`,
  fragmentShader: /* glsl */`
    varying float vA; varying vec3 vC;
    void main(){
      float d = length(gl_PointCoord - .5);
      if(d > .5) discard;
      float a = smoothstep(.5, 0., d); a *= a;
      gl_FragColor = vec4(vC * a * vA, 1.);
    }`,
});

const points = new THREE.Points(geo, mat);
const group = new THREE.Group();
group.add(points);
camera.add(group);
group.position.z = -7;

// faint orbit rings that frame the core
const ringMat = new THREE.LineBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending });
const orbit = new THREE.Group();
[2.45, 2.7].forEach((R, k) => {
  const pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)); }
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
  l.rotation.x = k ? 1.25 : 1.4; l.rotation.y = k ? 0.4 : -0.3; orbit.add(l);
});
camera.add(orbit);
orbit.position.z = -7;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? 0.18 : 0.22, 0.42, 0.38);   // restrained glow: only real light sources bloom
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d, d); vec2 off = d * r2 * .003;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(c, c * vec3(.9, 1.02, 1.1), smoothstep(.25, 0., l));
      c = mix(c, c * vec3(1.06, 1., .93), smoothstep(.2, .8, l));
      c *= 1. - r2 * .85;
      c += (h(vUv * 997. + fract(uTime * 7.)) - .5) * .016;
      gl_FragColor = vec4(c, 1.);
    }`,
});
if (!mobile) composer.addPass(grade);
composer.addPass(new OutputPass());

let lastW = innerWidth, lastH = innerHeight;
function resize() {
  // phones fire resize when the address bar shows/hides: ignore small height-only changes
  if (mobile && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return;
  lastW = innerWidth; lastH = innerHeight;
  camera.aspect = innerWidth / innerHeight; camera.fov = lens(); camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
}
addEventListener('resize', resize);

const ptsEl = document.getElementById('hud-pts'); if (ptsEl) ptsEl.textContent = N.toLocaleString('en-US');
const fpsEl = document.getElementById('hud-fps');

// adaptive resolution: compare steady 30-frame averages with the best steady average seen
// (single fast frames are ignored), and only step down when the device is clearly struggling
let best = 1, win = 0, winN = 0, calm = 0, warm = 0;
const PR_MIN = Math.max(0.8, PR_MAX * 0.6);
function adapt(dt) {
  if (dt <= 0 || dt > 0.25) return;
  win += dt; winN++;
  if (winN < 30) return;
  const avg = win / winN; win = 0; winN = 0;
  if (++warm < 3) { best = Math.min(best, avg); return; }   // let the scene settle first
  best = Math.min(best, avg);
  let next = PR;
  if (avg > best * 1.45 && avg > 1 / 50 && PR > PR_MIN) { next = Math.max(PR_MIN, PR - 0.1); calm = 0; }
  else if (avg < best * 1.12) { if (++calm > 4 && PR < PR_MAX) { next = Math.min(PR_MAX, PR + 0.1); calm = 0; } }
  else calm = 0;
  if (Math.abs(next - PR) > 1e-3) { PR = next; renderer.setPixelRatio(PR); composer.setPixelRatio(PR); mat.uniforms.uPR.value = PR; renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
}
const clock = new THREE.Clock();
const cam = { x: 0, y: 32, z: 34, pitch: -0.5, yaw: 0, roll: 0 };
let vis = 1;
let mode = 'city', cityShown = true;
const deckV = { yaw: Math.PI, pitch: -0.4 };
const ci = { x: 0, y: 3.4, z: 32.85, th: 0, p: 0, r: 0 }, camLocal = new THREE.Vector3();
let morph = 0, gx = 0, dim = 1, sc = 1, rx = 0, ry = 0, spin = 0, frames = 0, acc = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const k = 1 - Math.exp(-dt * 2.6);
  morph += (S.target - morph) * k;
  const halfW = Math.tan(THREE.MathUtils.degToRad(20)) * 7 * camera.aspect;
  gx += ((mobile ? 0 : S.x * halfW * 0.55) - gx) * k;
  dim += ((mobile ? S.dim * 0.7 : S.dim) - dim) * k;
  sc += (S.s - sc) * k;
  rx += (S.my * 0.25 - rx) * (1 - Math.exp(-dt * 3));
  ry += (S.mx * 0.45 - ry) * (1 - Math.exp(-dt * 3));
  spin += dt * (reduced ? 0.02 : 0.09);

  mat.uniforms.uTime.value = reduced ? 0 : t;
  mat.uniforms.uMorph.value = morph;
  vis += ((S.vis ?? 1) - vis) * k;
  mat.uniforms.uDim.value = dim * vis;
  // world switch: the city, the atrium inside One Times Square, or the roof deck
  const want = S.mode || 'city';
  let snap = false;
  if (want !== mode) {
    // hand the camera over exactly where it is, so crossing the threshold never cuts
    if (want === 'in') {
      ci.x = (camera.position.x - TO.x) / TS; ci.y = (camera.position.y - TO.y) / TS; ci.z = (camera.position.z - TO.z) / TS;
      ci.th = camera.rotation.y; ci.p = camera.rotation.x; ci.r = camera.rotation.z;
    } else if (mode === 'in') {
      cam.x = camera.position.x; cam.y = camera.position.y; cam.z = camera.position.z;
      cam.yaw = camera.rotation.y; cam.pitch = camera.rotation.x; cam.roll = camera.rotation.z;
    }
    mode = want; snap = false;
  }
  // the interior is drawn whenever you are near the portal or inside; the city is hidden only deep inside the atrium
  const deep = mode === 'in' && ci.z < 22 && ci.y < tower.H - 6;
  tower.group.visible = mode === 'in' || (S.enter || 0) > 0.15;
  if (cityShown === deep) { cityShown = !deep; cityObjs.forEach((o) => { o.visible = cityShown; }); }
  // camera flight follows per-section keyframes written by main.js (CORE.cz / CORE.cy)
  const tz = S.cz ?? 34, ty = S.cy ?? 32, en = S.enter || 0;
  const kc = 1 - Math.exp(-dt * 2.2);
  const around = 0;   // the walk now ends at the portal, dead ahead
  cam.x += ((S.cx ? S.cx : Math.sin(tz * 0.03) * 0.3 * Math.min(1, Math.max(0, (tz + 30) / 24))) + around - cam.x) * kc;   // aerial drift fades out before the square
  cam.y += (ty - cam.y) * kc;
  cam.z += (tz - cam.z) * kc;
  const hN = Math.min(1, Math.max(0, (cam.y - 4.4) / 27.6));
  const ky = 1 - Math.exp(-dt * 1.6);
  cam.yaw += ((S.yaw || 0) - cam.yaw) * ky;
  cam.roll += ((S.roll || 0) - cam.roll) * ky;
  const onFoot = 1 - Math.min(1, Math.max(0, (cam.y - 0.2) / 1.6));
  cam.pitch += ((S.lift || 0) - 0.5 * hN + 0.07 * (1 - Math.min(1, Math.max(0, (cam.y - 4.4) / 3))) + 0.17 * onFoot * (1 - en) - 0.03 * en - cam.pitch) * kc;
  city.setEnter(en);
  if (mode === 'in') {
    const kk = snap ? 1 : 1 - Math.exp(-dt * 2.4);
    ci.y += ((S.iy ?? 1.7) - ci.y) * kk; ci.z += ((S.iz ?? 0) - ci.z) * kk; ci.th += ((S.ith ?? 0) - ci.th) * kk; ci.p += ((S.ipitch ?? 0) - ci.p) * kk;
    ci.x += (0 - ci.x) * kk; ci.r += (0 - ci.r) * kk;
    camLocal.set(ci.x, ci.y, ci.z);
    camera.position.copy(camLocal).multiplyScalar(TS).add(TO);
    camera.rotation.set(ci.p - S.my * 0.04, ci.th - S.mx * 0.08 + Math.sin(t * 0.11) * 0.02, ci.r + Math.sin(t * 0.07) * 0.004);
    tower.update(reduced ? 0 : t, camLocal);
    if (cityShown) city.update(reduced ? 0 : t, camera.position);
  } else {
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(cam.pitch - S.my * 0.04, cam.yaw - S.mx * 0.08, cam.roll - Math.cos(cam.z * 0.06) * 0.03);
    city.update(reduced ? 0 : t, camera.position);
  }
  const ks = mode === 'in' || (S.enter || 0) > 0.01 ? TS : 1;   // same on-screen size; close enough never to sit behind the facade
  group.position.set(gx * ks, 0, -7 * ks); orbit.position.set(gx * ks, 0, -7 * ks);
  mat.uniforms.uSize.value = (mobile ? 16 : 14) * ks;
  group.rotation.set(rx, spin + ry, 0); group.scale.setScalar(sc * ks);
  orbit.rotation.z = t * 0.05; orbit.scale.setScalar(sc * ks);
  ringMat.opacity = 0.08 * Math.max(0, 1 - Math.abs(morph) * 1.4) * vis;

  grade.uniforms.uTime.value = t;
  composer.render();
  adapt(dt);
  frames++; acc += dt; if (acc > 0.5 && fpsEl) { fpsEl.textContent = Math.round(frames / acc); frames = 0; acc = 0; }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.dispatchEvent(new Event('core:ready'));
