// The Studio: the interior you step into from Times Square.
// A full-height atrium (it fills One Times Square) in black stone and glass, ringed by balconies with light ribbons.
// A glass platform carries the camera up the core; each section of the site is a floor:
//   Library (About) · Ops floor (Experience) · Workshop (Projects, AI agents)
//   Attention wall (Research) · Skill lattice (Skills) · Certification gallery (Certs)
// Units are metres; the group sits far from the city and is shown only while inside.
export function buildTower(THREE, { mobile }) {
  const G = new THREE.Group();
  const uTime = { value: 0 };
  const uO = { value: new THREE.Vector3() }, uS = { value: 1 };
  const R = 16, H = 640.0, SLAB = 6, RIN = 12.5, EYE = 3.4, DOORZ = 29.87;
  const U = { uTime, uO, uS };

  const VS = /* glsl */`
    uniform vec3 uO; uniform float uS; varying vec3 vT; varying vec3 vL; varying vec3 vN; varying float vDist; varying vec2 vUv;
    void main(){
      vec4 lp = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        lp = instanceMatrix * lp; n = mat3(instanceMatrix) * n;
      #endif
      vec4 wp = modelMatrix * lp; vT = (wp.xyz - uO) / uS; vL = position; vN = normalize(mat3(modelMatrix) * n); vUv = uv;
      vec4 mv = viewMatrix * wp; vDist = -mv.z / uS; gl_Position = projectionMatrix * mv;
    }`;
  const LIB = /* glsl */`
    uniform float uTime; uniform vec3 uO; uniform float uS;
    varying vec3 vT; varying vec3 vL; varying vec3 vN; varying float vDist; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    vec3 fogIn(vec3 c, float d, float y){
      float f = 1. - exp(-d * .016);
      vec3 fc = mix(vec3(.01, .012, .02), vec3(.045, .055, .085), clamp(y / 240., 0., 1.));
      return mix(c, fc, clamp(f, 0., 1.) * .8);
    }`;
  const mat = (frag, extra = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: LIB + frag, ...extra });
  const add = (m) => { m.frustumCulled = false; G.add(m); return m; };

  // ---------- the shell: dark stone with vertical light fins and office floors behind the balconies ----------
  add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 160, 1, true).translate(0, H / 2, 0), mat(/* glsl */`
    void main(){
      float a = atan(vT.x, vT.z) / 6.2831853 + .5;
      float fin = smoothstep(.465, .5, abs(fract(a * 72.) - .5));
      float fl = fract(vT.y / ${SLAB.toFixed(1)}), floorN = floor(vT.y / ${SLAB.toFixed(1)});
      // dark glass with soft aurora light drifting slowly upward: no lines, nothing to strobe
      float u = a * 6.2831853;
      vec2 q = vec2(cos(u), sin(u)) * 2.2;
      float f1 = vn(q * 1.3 + vec2(vT.y * .012 - uTime * .025, 0.)), f2 = vn(q * 2.1 - vec2(0., vT.y * .02 - uTime * .018));
      float band = smoothstep(.35, .85, f1 * .65 + f2 * .35);
      vec3 aur = mix(vec3(.25, .75, 1.), vec3(.62, .45, 1.), smoothstep(.3, .7, f2));
      vec3 c = vec3(.01, .011, .016) + aur * band * .07 + vec3(1., .8, .6) * .006;
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.);
    }`, { side: THREE.BackSide })));

  // ---------- balconies: slabs with light-ribbon edges, fascias, glass balustrades ----------
  const floorsY = []; for (let y = 30; y < H - 8; y += 30) floorsY.push(y);   // one floor every 30 m: calm while rising
  const dummy = new THREE.Object3D();
  const instY = (geo, m, ys, dy = 0) => {
    const im = new THREE.InstancedMesh(geo, m, ys.length);
    ys.forEach((y, i) => { dummy.position.set(0, y + dy, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    return add(im);
  };
  instY(new THREE.RingGeometry(RIN, R, 128, 1).rotateX(-Math.PI / 2), mat(/* glsl */`
    void main(){
      float r = length(vT.xz), fn = floor(vT.y / ${SLAB.toFixed(1)} + .5);
      vec3 rib = mod(fn, 5.) == 2. ? vec3(.4, .9, 1.) : (mod(fn, 7.) == 3. ? vec3(1., .72, .4) : vec3(.9, .95, 1.));
      float edge = smoothstep(.16, 0., r - ${RIN.toFixed(2)});
      float a = atan(vT.x, vT.z) / 6.2831853;
      vec3 c;
      if (gl_FrontFacing) {
        // top: polished black glass with inlaid light lines and a soft sheen
        vec3 V = normalize(vT - (cameraPosition - uO));
        float fres = pow(1. - clamp(abs(V.y), 0., 1.), 3.);
        c = vec3(.01, .011, .014) + vec3(.6, .75, 1.) * fres * .1;
      } else {
        // underside: slotted light coffers
        c = vec3(.014, .015, .02) + vec3(.6, .75, 1.) * smoothstep(4., 0., r - ${RIN.toFixed(2)}) * .02;
      }
      c += rib * edge * .7;
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.);
    }`, { side: THREE.DoubleSide }), floorsY);
  instY(new THREE.CylinderGeometry(RIN, RIN, 0.5, 160, 1, true), mat(/* glsl */`
    void main(){ float b = smoothstep(.07, 0., vL.y + .25), t = smoothstep(.05, 0., .25 - vL.y);
      vec3 c = vec3(.02, .021, .026) + vec3(.85, .93, 1.) * (b * .6 + t * .12);
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }`, { side: THREE.DoubleSide }), floorsY, -0.25);
  instY(new THREE.CylinderGeometry(RIN + 0.05, RIN + 0.05, 1.05, 160, 1, true).translate(0, 0.525, 0), mat(/* glsl */`
    void main(){ float rail = smoothstep(.05, 0., 1.05 - vL.y);
      vec3 c = vec3(.25, .4, .55) * .035 + vec3(.8, .9, 1.) * rail * .35;
      gl_FragColor = vec4(c * (1. - clamp(vDist / 140., 0., .8)), 1.); }`,
  { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), floorsY);

  // ---------- lobby floor: black marble with veins, an inlaid ring of light, reflections of the ribbons ----------
  add(new THREE.Mesh(new THREE.CircleGeometry(R, 128).rotateX(-Math.PI / 2), mat(/* glsl */`
    void main(){
      float r = length(vT.xz), a = atan(vT.x, vT.z);
      float vein = smoothstep(.02, 0., abs(vn(vT.xz * .7 + vn(vT.xz * 3.) * 1.5) - .5)) * .35;
      vec3 V = normalize(vT - (cameraPosition - uO));
      float fres = pow(1. - clamp(-V.y, 0., 1.), 3.);
      vec3 c = vec3(.012, .012, .015) + vec3(.06, .06, .07) * vein;
      c += vec3(.5, .85, 1.) * smoothstep(.06, 0., abs(r - 4.5)) * 1.4 + vec3(.5, .85, 1.) * smoothstep(.03, 0., abs(r - 4.9)) * .5;
      float rad = smoothstep(.488, .5, abs(fract(a / 6.2831853 * 12.) - .5)) * step(4.9, r);
      c += vec3(.6, .8, 1.) * rad * (.12 + .9 * smoothstep(.96, 1., fract(r * .12 + uTime * .25)));
      c += vec3(.8, .9, 1.) * fres * .22 * (.6 + .4 * vn(vT.xz * .3 + uTime * .02));
      gl_FragColor = vec4(fogIn(c, vDist, 0.), 1.);
    }`)));
  // the doors you came through, glowing with the street behind them
  const portal = add(new THREE.Mesh(new THREE.PlaneGeometry(5, 5.5).translate(0, 2.75, 0), mat(/* glsl */`
    void main(){ vec2 u = vUv; float frame = step(u.x, .03) + step(.97, u.x) + step(.975, u.y);
      vec3 street = mix(vec3(1., .35, .7), vec3(.3, .75, 1.), u.x + .2 * sin(u.y * 9. + uTime)) * .55;
      vec3 c = frame > 0. ? vec3(1.6, 1.8, 2.) : street * (.5 + .5 * u.y) + step(.48, abs(u.x - .5)) * .0;
      c = mix(c, vec3(.03, .035, .04), step(abs(u.x - .5), .004));
      gl_FragColor = vec4(fogIn(c, vDist, 2.), 1.); }`)));
  portal.visible = false;


  // ---------- the entrance corridor: mirror floor, glass walls, frames of light, inner doors into the atrium ----------
  const CZ0 = R - 0.4, CZ1 = DOORZ, CW = 6.55, CH = 10.6;
  const frameZ = []; for (let z = CZ0 + 2.4; z < CZ1 - 0.8; z += 1.7) frameZ.push(z);
  const corr = new THREE.Group(); G.add(corr);
  const cAdd = (m) => { m.frustumCulled = false; corr.add(m); return m; };
  const FZ = frameZ.map((z) => z.toFixed(2)).join(', ');
  const cfloor = cAdd(new THREE.Mesh(new THREE.PlaneGeometry(CW * 2, CZ1 - CZ0).rotateX(-Math.PI / 2).translate(0, 0.003, (CZ0 + CZ1) / 2), mat(/* glsl */`
    const float FZ[${frameZ.length}] = float[](${FZ});
    void main(){
      vec3 V = normalize(vT - (cameraPosition - uO));
      float fres = pow(1. - clamp(-V.y, 0., 1.), 2.);
      float refl = 0.;
      for (int k = 0; k < ${frameZ.length}; k++) refl += exp(-abs(vT.z - FZ[k]) * (5. - fres * 3.)) * (1. - smoothstep(3., 6.5, abs(vT.x)) * .5);
      float pulse = .5 + .5 * sin(vT.z * 1.4 + uTime * 3.);
      vec3 c = vec3(.008, .009, .012) + vec3(.55, .85, 1.) * refl * (.18 + .25 * fres) * (.7 + .3 * pulse);
      c += vec3(.5, .85, 1.) * smoothstep(.06, 0., abs(vT.x)) * (.5 + .5 * pulse) + vec3(.6, .9, 1.) * smoothstep(.04, 0., abs(abs(vT.x) - 5.9)) * .35 + vec3(.6, .9, 1.) * smoothstep(.03, 0., abs(abs(vT.x) - 2.2)) * .18;
      c += vec3(1., .95, .9) * smoothstep(1.2, 0., abs(vT.x)) * fres * .12;
      gl_FragColor = vec4(fogIn(c, vDist, 0.), 1.);
    }`)));
  const wallM = mat(/* glsl */`
    void main(){
      float seam = smoothstep(.48, .5, abs(fract(vT.z / .675) - .5));
      float rail = smoothstep(.05, 0., abs(vT.y - 1.1)) + smoothstep(.04, 0., abs(vT.y - 9.2)) * .6;
      float data = step(.93, fract(vT.y * 6. + uTime * .4 + floor(vT.z / .675) * .37)) * step(1.6, vT.y) * step(vT.y, 8.6) * step(.5, fract(vT.z / .675 * 4.));
      vec3 c = vec3(.012, .014, .02) * (.7 + .3 * vT.y / 10.6) + vec3(.4, .6, .8) * seam * .06 + vec3(.6, .9, 1.) * rail * .45 + vec3(.3, .75, 1.) * data * .25;
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.);
    }`);
  [-1, 1].forEach((sx) => { const w = cAdd(new THREE.Mesh(new THREE.PlaneGeometry(CZ1 - CZ0, CH), wallM)); w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * CW, CH / 2, (CZ0 + CZ1) / 2); });
  const ceil = cAdd(new THREE.Mesh(new THREE.PlaneGeometry(CW * 2, CZ1 - CZ0).rotateX(Math.PI / 2).translate(0, CH, (CZ0 + CZ1) / 2), mat(/* glsl */`
    void main(){ float slot = smoothstep(.62, .5, abs(vT.x)) + smoothstep(.12, .08, abs(abs(vT.x) - 3.8)) * .5; float louv = smoothstep(.46, .5, abs(fract(vT.z * 2.) - .5));
      vec3 c = vec3(.01, .011, .014) + vec3(1.3, 1.25, 1.15) * slot * (.8 + .2 * louv) + vec3(.5, .7, .9) * louv * .03;
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }`)));
  const endW = cAdd(new THREE.Mesh(new THREE.PlaneGeometry(CW * 2, CH), mat(/* glsl */`
    void main(){ vec2 q = vUv - vec2(.5, .45); vec3 c = mix(vec3(.5, .8, 1.), vec3(1.), smoothstep(.5, 0., length(q))) * .9; gl_FragColor = vec4(c, 1.); }`)));
  endW.visible = false;   // the corridor opens straight onto the street portal
  // frames of light, with a pulse running toward the atrium
  const frameList = [];
  frameZ.forEach((z) => {
    frameList.push({ p: new THREE.Vector3(-CW + 0.08, CH / 2, z), s: [0.14, CH, 0.14] }, { p: new THREE.Vector3(CW - 0.08, CH / 2, z), s: [0.14, CH, 0.14] }, { p: new THREE.Vector3(0, CH - 0.08, z), s: [CW * 2, 0.14, 0.14] });
  });
  const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(/* glsl */`
    void main(){ float pulse = pow(.5 + .5 * sin(vT.z * 1.4 + uTime * 3.), 6.);
      gl_FragColor = vec4(vec3(.55, .88, 1.) * (1.1 + pulse * 2.2), 1.); }`), frameList.length);
  frameList.forEach((f, i) => { dummy.position.copy(f.p); dummy.rotation.set(0, 0, 0); dummy.scale.set(...f.s); dummy.updateMatrix(); frames.setMatrixAt(i, dummy.matrix); });
  cAdd(frames);
  // inner glass doors at the mouth of the atrium
  const innerDoorM = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: LIB + /* glsl */`
    void main(){ float e = step(vUv.x, .006) + step(.994, vUv.x) + step(vUv.y, .01) + step(.99, vUv.y);
      float bar = smoothstep(.012, 0., abs(vUv.y - .3)) * step(.15, vUv.x) * step(vUv.x, .85);
      gl_FragColor = e > 0. ? vec4(.08, .09, .1, 1.) : vec4(vec3(.25, .4, .55) * .2 + vec3(.6, .9, 1.) * bar * 1.5, .1 + bar * .6); }` });
  const innerDoors = [-1, 1].map((sx) => { const m = cAdd(new THREE.Mesh(new THREE.PlaneGeometry(CW, CH - 0.15), innerDoorM)); m.position.set(sx * CW / 2, (CH - 0.15) / 2, CZ0 + 0.7); m.renderOrder = 3; return m; });
  const doorFrame = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(`void main(){ gl_FragColor = vec4(vec3(1.4, 1.8, 2.2), 1.); }`), 3);
  [[0, CH - 0.15, CW * 2 + 0.2, 0.12], [-CW, CH / 2, 0.12, CH], [CW, CH / 2, 0.12, CH]].forEach(([x, y, w, h], i) => { dummy.position.set(x, y, CZ0 + 0.66); dummy.rotation.set(0, 0, 0); dummy.scale.set(w, h, 0.08); dummy.updateMatrix(); doorFrame.setMatrixAt(i, dummy.matrix); });
  cAdd(doorFrame);
  // a few motes drifting in the corridor light
  {
    const n = mobile ? 160 : 380, pp = new Float32Array(n * 3), rr = new Float32Array(n);
    for (let i = 0; i < n; i++) { pp.set([(Math.random() - 0.5) * CW * 1.8, Math.random() * CH, CZ0 + Math.random() * (CZ1 - CZ0)], i * 3); rr[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pp, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    cAdd(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`uniform float uTime, uS; attribute float aR; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y + uTime * (.05 + aR * .1), ${CH.toFixed(1)}); p.x += sin(uTime * .3 + aR * 20.) * .1;
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (1. + aR * 2.) * 40. / (-mv.z / uS); vA = .3 + .7 * aR; }`,
      fragmentShader: /* glsl */`varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.85, .92, 1.) * smoothstep(.5, 0., d) * vA * .6, 1.); }` })));
  }

  // ---------- skylight, light shafts and dust ----------
  add(new THREE.Mesh(new THREE.RingGeometry(4.2, R, 96, 1).rotateX(Math.PI / 2).translate(0, H, 0), mat(/* glsl */`
    void main(){ vec2 g = abs(fract(vT.xz / 2.) - .5); float mull = step(.47, max(g.x, g.y));
      float r = length(vT.xz); vec3 c = mix(vec3(.55, .7, 1.) * .9, vec3(.05, .06, .08), mull) * (1. - r / 22.) + vec3(.6, .9, 1.) * smoothstep(.25, 0., r - 4.2) * 2.;
      gl_FragColor = vec4(c, 1.); }`)));
  const shaftM = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vH; uniform vec3 uO;
      void main(){ vH = position.y / ${H.toFixed(1)}; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.5); float a = e * smoothstep(0., .5, vH) * (.035 + .01 * sin(uTime * .3 + vH * 9.));
        gl_FragColor = vec4(vec3(.7, .82, 1.) * a, 1.); }`,
  });
  [[4.2, 0.3], [-3.6, 2.4], [1.5, 4.3]].forEach(([r, a]) => {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.5, H, 32, 1, true).translate(0, H / 2, 0), shaftM));
    m.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); m.rotation.z = 0.04 * Math.sign(r);
  });
  const ND = mobile ? 1600 : 4200, dp = new Float32Array(ND * 3), dr = new Float32Array(ND);
  for (let i = 0; i < ND; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 11.5; dp.set([Math.sin(a) * r, Math.random() * H, Math.cos(a) * r], i * 3); dr[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aR', new THREE.BufferAttribute(dr, 1));
  add(new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`uniform float uTime, uS; attribute float aR; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + uTime * (.15 + aR * .3), ${H.toFixed(1)}); p.x += sin(uTime * .2 + aR * 30.) * .4; p.z += cos(uTime * .17 + aR * 20.) * .4;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float dz = -mv.z / uS; gl_PointSize = (1.2 + aR * 2.) * 60. / dz; vA = (.25 + .75 * aR) * smoothstep(60., 4., dz); }`,
    fragmentShader: /* glsl */`varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.85, .9, 1.) * smoothstep(.5, 0., d) * vA * .5, 1.); }`,
  })));

  // ---------- glass lifts gliding up and down the void, with their cables ----------
  const NL = 10, liftM = mat(/* glsl */`
    void main(){ vec3 q = abs(vL) / vec3(1.1, 1.4, 1.1); float edge = step(.94, max(max(min(q.x, q.y), min(q.y, q.z)), min(q.x, q.z)));
      vec3 c = vec3(1., .82, .6) * .12 + vec3(.9, .95, 1.) * edge * 1.6;
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }`);
  const lifts = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 2.8, 2.2), liftM, NL); add(lifts);
  const liftS = Array.from({ length: NL }, (_, i) => ({ a: (i / NL) * 6.283 + 0.5, sp: 4 + Math.random() * 6, off: Math.random() * H }));
  const cab = []; liftS.forEach((l) => { const x = Math.sin(l.a) * 11.2, z = Math.cos(l.a) * 11.2; cab.push(x - 0.3, 0, z, x - 0.3, H, z, x + 0.3, 0, z, x + 0.3, H, z); });
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));

  // ---------- the platform you ride ----------
  const platform = add(new THREE.Mesh(new THREE.RingGeometry(0.2, 1.6, 64).rotateX(-Math.PI / 2), mat(/* glsl */`
    void main(){ float r = length(vL.xz); vec3 c = vec3(.04, .05, .06) + vec3(.5, .85, 1.) * (smoothstep(.06, 0., abs(r - 1.55)) * 2. + smoothstep(.03, 0., abs(r - 1.2)) * .6);
      gl_FragColor = vec4(c, 1.); }`, { side: THREE.DoubleSide })));

  // ---------- helpers for placing things on a floor, facing the core ----------
  // a floor's "view angle" th: the camera at the core looking along yaw th sees the point (-sin th, -cos th) * r
  const at = (th, r, y) => new THREE.Vector3(-Math.sin(th) * r, y, -Math.cos(th) * r);
  const faceIn = (o, th) => { o.rotation.set(0, th, 0); };           // local +z then points at the core
  const box1 = new THREE.BoxGeometry(1, 1, 1);
  const instList = (geo, m, list) => {
    const im = new THREE.InstancedMesh(geo, m, list.length); const col = new Float32Array(list.length * 3);
    list.forEach((it, i) => { dummy.position.copy(it.p); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); dummy.scale.set(...(it.s || [1, 1, 1])); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); col.set(it.c || [1, 1, 1], i * 3); });
    geo = geo.clone(); im.geometry = geo; geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); return add(im);
  };
  const VSC = VS.replace('varying vec2 vUv;', 'varying vec2 vUv; attribute vec3 aCol; varying vec3 vC;').replace('vUv = uv;', 'vUv = uv; vC = aCol;');
  const litC = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VSC, fragmentShader: LIB + /* glsl */`varying vec3 vC;
    void main(){ float gl = step(1.01, max(vC.r, max(vC.g, vC.b)));
      vec3 c = gl > .5 ? vC : vC * (.16 + .3 * max(vN.y, 0.) * vec3(1., .85, .65) + .22 * abs(vN.x) + .12 * abs(vN.z));
      gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }` });

  // ================= LIBRARY (About · "Always learning") — floor 12 m, view angle 0 =================
  {
    const Y = 60, th = 0, spines = [], books = [];
    const leather = [[0.32, 0.12, 0.08], [0.12, 0.16, 0.12], [0.1, 0.11, 0.2], [0.35, 0.28, 0.16], [0.22, 0.06, 0.07], [0.5, 0.45, 0.38]];
    for (let row = 0; row < 7; row++) {
      let a = th - 0.62;
      while (a < th + 0.62) {
        const w = 0.05 + Math.random() * 0.05, h = 0.3 + Math.random() * 0.14, r = 15.6;
        const glow = Math.random() < 0.07, c = glow ? [0.9, 2.1, 2.6] : leather[(Math.random() * leather.length) | 0];
        spines.push({ p: at(a, r, Y + 0.25 + row * 0.52 + h / 2), ry: a, s: [w, h, 0.22], c });
        a += (w + 0.006) / r;
      }
    }
    if (mobile) spines.length = Math.min(spines.length, 1400);
    instList(box1, litC, spines);
    for (let row = 0; row < 8; row++) {     // warm light strips under each shelf
      const m = add(new THREE.Mesh(new THREE.CylinderGeometry(15.45, 15.45, 0.025, 64, 1, true, th + Math.PI - 0.62, 1.24), mat(/* glsl */`void main(){ gl_FragColor = vec4(vec3(2., 1.55, 1.05), 1.); }`, { side: THREE.DoubleSide })));
      m.position.y = Y + 0.22 + row * 0.52;
    }
    for (let i = 0; i < 46; i++) {           // volumes drifting out of the shelves, pages lit
      const a = th + (Math.random() - 0.5) * 1.1, r = 8.5 + Math.random() * 4.5;
      books.push({ p: at(a, r, Y + 1 + Math.random() * 4), ry: Math.random() * 6, rx: (Math.random() - 0.5) * 0.6, s: [0.34, 0.25, 0.05], c: Math.random() < 0.5 ? [2.2, 1.9, 1.4] : [0.9, 1.9, 2.4] });
    }
    const bm = instList(box1, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VSC.replace('vec4 wp = modelMatrix * lp;', 'float sd = fract(lp.x * 7.3 + lp.z * 3.1); lp.y += sin(uTime * .5 + sd * 30.) * .25; vec4 wp = modelMatrix * lp;').replace('uniform vec3 uO;', 'uniform vec3 uO; uniform float uTime;'),
      fragmentShader: LIB + /* glsl */`varying vec3 vC; void main(){ vec3 q = abs(vL); float edge = step(.46, max(q.x, q.y)); vec3 c = mix(vec3(.05, .04, .035), vC, edge * .9 + .1);
        gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }` }), books);
    bm.userData.spin = true;
  }

  // ================= OPS FLOOR (Experience) — floor 30 m, view angle 1.15 =================
  {
    const Y = 150, th = 1.15;
    const wall = add(new THREE.Mesh(new THREE.CylinderGeometry(15.55, 15.55, 4.6, 96, 1, true, th + Math.PI - 0.62, 1.24), mat(/* glsl */`
      void main(){
        vec2 u = vec2(1. - vUv.x, vUv.y); vec2 g = u * vec2(9., 3.); vec2 id = floor(g), f = fract(g);
        float border = step(f.x, .03) + step(.97, f.x) + step(f.y, .04) + step(.96, f.y);
        float kind = floor(hash(id) * 5.), t = uTime;
        vec3 cy = vec3(.3, .85, 1.), am = vec3(1., .7, .3), rd = vec3(1., .25, .25);
        vec3 c = vec3(.01, .025, .05);
        if (kind < 1.) { float y = .5 + .3 * (vn(vec2(f.x * 6. + t * .4 + id.x * 9., id.y)) - .5) * 2.; c += cy * smoothstep(.025, 0., abs(f.y - y)) * 1.4 + cy * .08 * step(f.y, y); }
        else if (kind < 2.) { float b = floor(f.x * 12.), hgt = .2 + .6 * vn(vec2(b * .7, t * .3 + id.x)); c += mix(cy, am, step(.8, hgt)) * step(f.y, hgt) * step(.2, fract(f.x * 12.)) * .9; }
        else if (kind < 3.) { float row = floor(f.y * 7. + t * .5), fr = fract(f.y * 7. + t * .5); float sev = hash(vec2(row, id.x));
          c += (sev > .85 ? rd : sev > .6 ? am : cy) * step(.25, fr) * step(fr, .75) * (step(f.x, .06) * 1.5 + step(.1, f.x) * step(f.x, .3 + .6 * hash(vec2(row, 2.))) * .35); }
        else if (kind < 4.) { vec2 q = f * 2. - 1.; float ring = smoothstep(.03, 0., abs(length(q) - .55)); float sweep = smoothstep(.3, 0., abs(mod(atan(q.y, q.x) - t, 6.283) - .3)) * step(length(q), .55);
          c += cy * (ring * .8 + sweep * .5) + rd * step(length(q - vec2(.2, .15)), .04) * step(.5, fract(t)); }
        else { float n = step(.3, f.y) * step(f.y, .7) * step(.15, f.x) * step(f.x, .85) * step(.4, hash(floor(vec2(f.x * 10., t * .5)))); c += am * n * .9; }
        c += vec3(.4, .7, 1.) * border * .25;
        float scan = .9 + .1 * sin(vUv.y * 600. - t * 4.);
        gl_FragColor = vec4(fogIn(c * scan * 1.15, vDist, vT.y), 1.);
      }`, { side: THREE.BackSide })));
    wall.position.y = Y + 0.6 + 2.3;
    const desks = [];
    for (let k = 0; k < 9; k++) { const a = th - 0.48 + k * 0.12; desks.push({ p: at(a, 13.9, Y + 0.45), ry: a, s: [1.3, 0.9, 0.6], c: [0.03, 0.035, 0.045] }); desks.push({ p: at(a, 13.95, Y + 1.15), ry: a, rx: -0.3, s: [0.9, 0.5, 0.04], c: [0.05, 0.16, 0.24] }); }
    instList(box1, litC, desks);
  }

  // ================= WORKSHOP — holographic tables (Projects 48 m @ 2.3, AI agents 60 m @ 3.35) =================
  const holoM = new THREE.ShaderMaterial({
    uniforms: { ...U, uCol: { value: new THREE.Color(0.35, 0.9, 1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: VS, fragmentShader: LIB + /* glsl */`uniform vec3 uCol;
      void main(){ float scan = .65 + .35 * sin(vT.y * 60. - uTime * 3.); float fl = .85 + .15 * step(.5, fract(uTime * 7. + vT.x));
        gl_FragColor = vec4(uCol * scan * fl * 1.2 * (1. - clamp(vDist / 60., 0., .7)), 1.); }`,
  });
  const holoMs = [holoM, holoM.clone(), holoM.clone()]; holoMs[1].uniforms.uCol.value = new THREE.Color(1, 0.72, 0.35); holoMs[2].uniforms.uCol.value = new THREE.Color(0.7, 0.55, 1);
  holoMs.slice(1).forEach((m) => { m.uniforms.uTime = uTime; m.uniforms.uO = uO; m.uniforms.uS = uS; });
  const spinners = [], sizedPts = [];
  const table = (Y, th, a, build) => {
    const p = at(a, 13.6, Y);
    const t = add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.9, 40).translate(0, 0.45, 0), mat(/* glsl */`
      void main(){ float top = step(.85, vL.y + .45); float r = length(vL.xz); vec3 c = vec3(.02, .022, .028) + vec3(.4, .85, 1.) * top * (smoothstep(.05, 0., abs(r - .78)) * 2. + smoothstep(.4, 0., r) * .4);
        gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }`)));
    t.position.copy(p);
    const cone = add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.15, 1.4, 32, 1, true).translate(0, 1.6, 0), new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: LIB + `void main(){ gl_FragColor = vec4(vec3(.3, .75, 1.) * .05 * (1. - vUv.y), 1.); }` })));
    cone.position.copy(p);
    const holo = new THREE.Group(); holo.position.copy(p).add(new THREE.Vector3(0, 2.3, 0)); G.add(holo); build(holo); spinners.push(holo);
  };
  const edges = (g, m) => new THREE.LineSegments(new THREE.EdgesGeometry(g), m);
  // Projects floor
  table(240, 2.3, 2.3 - 0.3, (h) => {        // Claude Quant Skills: live candlesticks
    const n = 16, im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1, 0.07), holoMs[0], n);
    im.userData.candles = Array.from({ length: n }, (_, i) => ({ x: (i - n / 2) * 0.11, ph: Math.random() * 6 }));
    im.frustumCulled = false; h.add(im); h.userData.candles = im;
  });
  table(240, 2.3, 2.3, (h) => { h.add(edges(new THREE.IcosahedronGeometry(0.7, 1), holoMs[2])); h.add(edges(new THREE.IcosahedronGeometry(0.42, 0), holoMs[0])); });
  table(240, 2.3, 2.3 + 0.3, (h) => {        // layers of a network / pipeline
    for (let k = 0; k < 4; k++) { const l = edges(new THREE.BoxGeometry(1.1, 0.02, 0.8, 4, 1, 3), holoMs[k % 2 ? 1 : 0]); l.position.y = (k - 1.5) * 0.32; h.add(l); }
  });
  // AI agents floor
  table(330, 3.35, 3.35 - 0.3, (h) => {       // RedTeamCrucible: four agents around a verdict
    h.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), holoMs[1]));
    for (let k = 0; k < 4; k++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), holoMs[k % 2 ? 2 : 0]); const a = k * Math.PI / 2; o.position.set(Math.cos(a) * 0.62, (k % 2 ? 0.2 : -0.2), Math.sin(a) * 0.62); h.add(o); }
    h.add(edges(new THREE.TorusGeometry(0.62, 0.005, 4, 48).rotateX(Math.PI / 2), holoMs[0]));
  });
  table(330, 3.35, 3.35, (h) => { h.add(edges(new THREE.TorusKnotGeometry(0.42, 0.1, 64, 6), holoMs[0])); });
  table(330, 3.35, 3.35 + 0.3, (h) => {       // a strand of reasoning: helix of tokens
    const pts = []; for (let i = 0; i < 90; i++) { const y = (i / 90 - 0.5) * 1.6, a = y * 7; pts.push(Math.cos(a) * 0.35, y, Math.sin(a) * 0.35, Math.cos(a + Math.PI) * 0.35, y, Math.sin(a + Math.PI) * 0.35); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); h.add(new THREE.LineSegments(g, holoMs[2]));
  });

  // ================= RESEARCH — the attention wall, 72 m @ 4.4 =================
  {
    const Y = 420, th = 4.4, n = 16, cells = [];
    const base = at(th, 14.2, Y + 3.25);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const off = new THREE.Vector3((j - (n - 1) / 2) * 0.33, ((n - 1) / 2 - i) * 0.33, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), th);
      cells.push({ p: base.clone().add(off), ry: th, s: [0.3, 0.3, 0.3], c: [i, j, 0] });
    }
    const aw = instList(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: U, vertexShader: VSC, fragmentShader: LIB + /* glsl */`varying vec3 vC;
        void main(){
          float i = vC.r, j = vC.g, head = floor(uTime / 4.), ph = fract(uTime / 4.);
          float span = 1. + 3. * hash(vec2(head, 1.)), shift = floor(hash(vec2(head, 2.)) * 5.) - 2., glob = floor(hash(vec2(head, 3.)) * 16.);
          float w = exp(-pow(j - i - shift, 2.) / span) + .8 * step(abs(j - glob), .5) * step(.5, hash(vec2(head, 4.))) + step(j, i) * .06;
          w *= smoothstep(0., .15, ph) * (1. - smoothstep(.85, 1., ph) * .6);
          vec3 c = mix(vec3(.01, .02, .04), vec3(.25, .8, 1.), clamp(w, 0., 1.)) + vec3(1.) * pow(clamp(w, 0., 1.), 4.) * .9;
          float e = step(.45, max(abs(vUv.x - .5), abs(vUv.y - .5)));
          gl_FragColor = vec4(fogIn(c * (1. - e * .6) * 1.4, vDist, vT.y), 1.);
        }`, side: THREE.DoubleSide }), cells);
    aw.userData.att = true;
  }

  // ================= SKILLS — a floating lattice, 84 m @ 5.45 =================
  {
    const Y = 510, th = 5.45, c0 = at(th, 10.5, Y + 2.6), q = [-1.6, -0.8, 0, 0.8, 1.6], pts = [], segs = [];
    q.forEach((x) => q.forEach((y) => q.forEach((z) => { if (Math.random() < 0.18) return; pts.push(x, y, z); })));
    for (let i = 0; i < pts.length; i += 3) for (let j = i + 3; j < pts.length; j += 3) {
      const d = Math.abs(pts[i] - pts[j]) + Math.abs(pts[i + 1] - pts[j + 1]) + Math.abs(pts[i + 2] - pts[j + 2]);
      if (d < 0.81 && Math.random() < 0.7) segs.push(pts[i], pts[i + 1], pts[i + 2], pts[j], pts[j + 1], pts[j + 2]);
    }
    const lat = new THREE.Group(); lat.position.copy(c0); G.add(lat); spinners.push(lat);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3)); lat.add(new THREE.LineSegments(sg, holoMs[0]));
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const ptsM = new THREE.PointsMaterial({ color: new THREE.Color(2.2, 2, 1.6), size: 0.12, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); sizedPts.push(ptsM); lat.add(new THREE.Points(pg, ptsM));
  }

  // ================= CERTIFICATIONS — a gallery of lit plaques, 96 m @ 6.5 =================
  {
    const Y = 600, th = 6.5;
    const certs = [['Business Valuation', 'CFI'], ['Financial Analysis', 'London Business School'], ['AI on Microsoft Azure', 'Microsoft'], ['AI For Everyone', 'DeepLearning.AI'],
      ['Investment Banking', 'J.P. Morgan · Forage'], ['Game Theory', 'Stanford · UBC'], ['Java Programming', 'Duke University'], ['Data Structures', 'UC San Diego']];
    const cw = 320, ch = 460, cv = document.createElement('canvas'); cv.width = cw * 8; cv.height = ch;
    const x = cv.getContext('2d');
    certs.forEach(([t, o], i) => {
      const ox = i * cw; const gr = x.createLinearGradient(ox, 0, ox, ch); gr.addColorStop(0, '#15120c'); gr.addColorStop(1, '#070605');
      x.fillStyle = gr; x.fillRect(ox, 0, cw, ch);
      x.strokeStyle = '#c9a45a'; x.lineWidth = 6; x.strokeRect(ox + 14, 14, cw - 28, ch - 28); x.lineWidth = 1.5; x.strokeRect(ox + 26, 26, cw - 52, ch - 52);
      x.beginPath(); x.arc(ox + cw / 2, 120, 46, 0, Math.PI * 2); x.strokeStyle = '#e6c477'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#e6c477'; x.font = '600 26px Georgia, serif'; x.textAlign = 'center'; x.fillText('✦', ox + cw / 2, 130);
      x.fillStyle = '#8a7a5a'; x.font = '500 14px "Geist Mono", monospace'; x.fillText('CERTIFIED · 0' + (i + 1), ox + cw / 2, 205);
      x.fillStyle = '#f4e6c4'; x.font = '600 30px Georgia, serif';
      const words = t.split(' '); let line = '', yy = 262;
      words.forEach((w) => { const tl = line ? line + ' ' + w : w; if (x.measureText(tl).width > cw - 70) { x.fillText(line, ox + cw / 2, yy); yy += 38; line = w; } else line = tl; });
      x.fillText(line, ox + cw / 2, yy);
      x.fillStyle = '#c9a45a'; x.font = '500 17px Geist, sans-serif'; x.fillText(o, ox + cw / 2, ch - 64);
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const plaqueM = new THREE.ShaderMaterial({ uniforms: { ...U, uTex: { value: tex } }, vertexShader: VSC,
      fragmentShader: LIB + /* glsl */`uniform sampler2D uTex; varying vec3 vC;
        void main(){ vec3 c = texture2D(uTex, vec2((vC.r + vUv.x) / 8., vUv.y)).rgb; c *= 1.7;
          gl_FragColor = vec4(fogIn(c, vDist, vT.y), 1.); }` });
    const list = [];
    for (let i = 0; i < 8; i++) { const a = th + 0.56 - i * 0.16; list.push({ p: at(a, 15.2, Y + 2.3), ry: a, s: [1.45, 2.08, 1], c: [i, 0, 0] }); }
    instList(new THREE.PlaneGeometry(1, 1), plaqueM, list);
    const lights = list.map((l) => ({ p: l.p.clone().multiplyScalar(0.985).setY(Y + 3.55), ry: l.ry, s: [1.2, 0.03, 0.12], c: [2.4, 2, 1.4] }));
    instList(box1, litC, lights);
  }


  // ---------- per-frame ----------
  const liftV = new THREE.Vector3();
  return {
    group: G,
    H, EYE, DOORZ,
    setOrigin(v, sc = 1) { uO.value.copy(v); uS.value = sc; G.position.copy(v); G.scale.setScalar(sc); sizedPts.forEach((m) => { m.size = 0.12 * sc; }); },
    update(t, camLocal) {
      uTime.value = t;
      platform.position.set(camLocal.x, camLocal.y - EYE, camLocal.z); platform.visible = camLocal.y > 8 && camLocal.y < H;
      const od = Math.min(1, Math.max(0, (CZ0 + 9 - camLocal.z) / 4.5)), ease = od * od * (3 - 2 * od);
      innerDoors.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (CW / 2 + ease * CW * 1.02); });
      liftS.forEach((l, i) => { const span = H - 8, u = (t * l.sp + l.off) % (2 * span); liftV.set(Math.sin(l.a) * 11.2, 1.4 + (u < span ? u : 2 * span - u), Math.cos(l.a) * 11.2); dummy.position.copy(liftV); dummy.rotation.set(0, l.a, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); lifts.setMatrixAt(i, dummy.matrix); });
      lifts.instanceMatrix.needsUpdate = true;
      spinners.forEach((h, i) => {
        h.rotation.y = t * (0.25 + (i % 3) * 0.08);
        const im = h.userData.candles;
        if (im) { im.userData.candles.forEach((c, k) => { const v = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.9 + c.ph + k * 0.4)); dummy.position.set(c.x, (Math.sin(k * 0.5 + t * 0.3) * 0.2), 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, v, 1); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); }); im.instanceMatrix.needsUpdate = true; }
      });
    },
  };
}
