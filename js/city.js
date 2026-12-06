// Night-time Manhattan-style city: setback towers in stone and brick, glass skyscrapers with LED trims,
// coloured floodlit crowns, Midtown billboards, sodium streets, traffic, rivers, suspension bridges,
// a far shore and a city-lit sky.
export function buildCity(THREE, scene, { mobile }) {
  const uTime = { value: 0 };
  const FOG = new THREE.Color(0.05, 0.05, 0.065);
  const common = { uTime, uFog: { value: FOG }, uDen: { value: 0.0155 } };
  const fogGLSL = /* glsl */`
    uniform vec3 uFog; uniform float uDen;
    vec3 applyFog(vec3 c, float d, float y){
      float f = 1. - exp(-uDen*uDen*d*d);
      f = max(f, (1. - exp(-uDen*uDen*d*d*2.2)) * exp(-max(y,0.)*.12) * .85);
      return mix(c, uFog, clamp(f,0.,1.));
    }`;
  const hashGLSL = /* glsl */`
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 pal(float t){
      t = fract(t);
      vec3 a = vec3(.28,.86,1.), b = vec3(1.,.32,.78), c = vec3(.56,.46,1.), d = vec3(1.,.66,.28), e = vec3(.3,1.,.72);
      return t < .2 ? mix(a,b,smoothstep(.1,.2,t)) : t < .4 ? mix(b,c,smoothstep(.3,.4,t)) : t < .6 ? mix(c,d,smoothstep(.5,.6,t)) : t < .8 ? mix(d,e,smoothstep(.7,.8,t)) : mix(e,a,smoothstep(.9,1.,t));
    }`;

  // ---------- city plan ----------
  const AVE = 6, STREET = 2.6, AVE_W = 1.9, ST_W = 0.55;
  const xSpan = mobile ? 24 : 36, zMin = -270, zMax = 34;
  const cluster = (z, x) => 26 * Math.exp(-Math.pow((z + 80) / 34, 2)) * Math.exp(-Math.pow(x / 26, 2))
                         + 22 * Math.exp(-Math.pow((z + 215) / 26, 2)) * Math.exp(-Math.pow(x / 22, 2));
  const parts = [];
  for (let ax = -xSpan; ax < xSpan; ax += AVE) {
    for (let sz = zMin; sz < zMax; sz += STREET) {
      const bx0 = ax + AVE_W / 2, bx1 = ax + AVE - AVE_W / 2, bz0 = sz + ST_W / 2, bz1 = sz + STREET - ST_W / 2;
      const n = 2 + (Math.random() < 0.5 ? 1 : 0), bw = (bx1 - bx0) / n;
      for (let k = 0; k < n; k++) {
        const cx = bx0 + bw * (k + 0.5), cz = (bz0 + bz1) / 2;
        const w = bw * (0.86 + Math.random() * 0.12), d = (bz1 - bz0) * (0.8 + Math.random() * 0.18);
        let h = 0.9 + Math.random() * 2.6 + cluster(cz, cx) * Math.pow(Math.random(), 1.3);
        if (Math.random() < 0.025) h += 10 + Math.random() * 12;
        const seed = Math.random(), glass = h > 8 && Math.random() < 0.42;
        if (h > 7 && !glass) {
          const tiers = 2 + ((Math.random() * 3) | 0); let y = 0, tw = w, td = d, rem = h;
          for (let i = 0; i < tiers; i++) {
            const th = i === tiers - 1 ? rem : rem * (0.45 + Math.random() * 0.2);
            parts.push({ x: cx, z: cz, w: tw, d: td, y, h: th, seed, type: 0, crown: i === tiers - 1 && seed > 0.5 });
            y += th; rem -= th; tw *= 0.72; td *= 0.72;
          }
          if (seed > 0.7) parts.push({ x: cx, z: cz, w: 0.08, d: 0.08, y, h: 1.2 + Math.random() * 3, seed, type: 2, crown: false });
        } else {
          parts.push({ x: cx, z: cz, w, d, y: 0, h, seed, type: glass ? 1 : 0, crown: h > 6 && seed > 0.55 });
        }
      }
    }
  }

  // ---------- buildings ----------
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const bMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`
      attribute vec4 aInfo; attribute vec3 aSize;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vInfo; varying vec3 vSize; varying float vDist;
      void main(){
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
        vW = wp.xyz; vN = normal; vUv = uv; vInfo = aInfo; vSize = aSize;
        vec4 mv = viewMatrix * wp; vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vInfo; varying vec3 vSize; varying float vDist;
      ${fogGLSL}
      ${hashGLSL}
      void main(){
        float seed = vInfo.x, type = vInfo.y, crown = vInfo.z, top = vInfo.w;
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        bool roof = N.y > .5;
        if (type > 1.5) {
          float blink = pow(.5 + .5 * sin(uTime * 2. + seed * 30.), 8.);
          vec3 c = vec3(.06, .06, .07) + vec3(1., .2, .2) * blink * step(top - .15, vW.y) * 3.;
          gl_FragColor = vec4(applyFog(c, vDist, vW.y), 1.); return;
        }
        bool glass = type > .5;
        float across = abs(N.x) > .5 ? vW.z : vW.x;
        vec2 cs = glass ? vec2(.2, .3) : vec2(.24, .33);
        vec2 cell = vec2(across / cs.x, vW.y / cs.y), id = floor(cell), f = fract(cell);
        float win = glass ? step(.06, f.x) * step(.14, f.y) * step(f.y, .9)
                          : step(.24, f.x) * step(f.x, .76) * step(.26, f.y) * step(f.y, .74);

        // materials: limestone, brick, dark stone / teal, bronze, blue glass
        float m = fract(seed * 7.13);
        vec3 alb = glass ? (m < .33 ? vec3(.10,.22,.26) : m < .66 ? vec3(.26,.18,.10) : vec3(.10,.13,.24))
                         : (m < .4 ? vec3(.58,.53,.46) : m < .75 ? vec3(.46,.26,.19) : vec3(.3,.3,.33));
        // ambient: cool skyglow from above, warm sodium bounce from below
        vec3 amb = vec3(.035, .04, .055) + vec3(.55, .32, .14) * .3 * exp(-vW.y * .45);
        vec3 c = alb * amb * (roof ? .6 : 1.);
        // pier/column relief so masonry reads as a facade, not a flat box
        if (!glass) c *= .8 + .2 * smoothstep(.0, .1, min(f.x, 1. - f.x));

        // sky reflection on glass
        vec3 R = reflect(-V, N);
        vec3 sky = mix(vec3(.2, .12, .09), vec3(.025, .035, .08), clamp(R.y * 2.5, 0., 1.));
        float fres = pow(1. - max(dot(N, V), 0.), 3.);
        c += sky * fres * (glass ? 1.2 : .15);
        if (glass) c += alb * .12 * (1. - win);

        // windows with interior mapping: a 3D room behind every lit pane
        float r = hash(id + seed * 113.1);
        float band = step(.9, hash(vec2(id.y, seed * 17.3)));
        float p = (glass ? .24 : .34) + band * .5;
        float lit = step(1. - p, r) * win * (roof ? 0. : 1.);
        float tone = hash(id.yx + seed * 7.7);
        vec3 wc = tone > (glass ? .5 : .84) ? vec3(.8, .9, 1.) : mix(vec3(1., .6, .26), vec3(1., .86, .62), tone);
        if (r > .995) wc = vec3(.45, .6, 1.) * (.7 + .3 * sin(uTime * 9. + r * 99.));
        vec3 T = abs(N.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
        vec3 rd = -V;
        vec3 q = vec3(dot(rd, T) / cs.x, rd.y / cs.y, max(dot(rd, -N), .05) / (cs.x * 1.3)) + vec3(1e-4);
        vec3 o = vec3(f, 0.);
        vec3 tt = vec3(q.x > 0. ? (1. - o.x) / q.x : -o.x / q.x, q.y > 0. ? (1. - o.y) / q.y : -o.y / q.y, (1. - o.z) / q.z);
        float th = min(min(tt.x, tt.y), tt.z);
        vec3 hit = o + q * th;
        bool back = th == tt.z, flr = th == tt.y && q.y < 0., cei = th == tt.y && q.y > 0.;
        float shade = back ? .55 : cei ? 1.2 - .7 * length(hit.xz - vec2(.5, .5)) : flr ? .3 : .42;
        shade *= mix(1., .5, hit.z);
        float sil = back ? step(hash(id * 2.3 + 8.1), .35) * step(hit.y, .5) * step(abs(hit.x - (.3 + .4 * hash(id + 2.2))), .12) : 0.;
        shade *= 1. - sil * .8;
        float blind = hash(id * 3.1 + 1.7) < .25 ? (f.y > .55 ? .3 : 1.) : 1.;
        float inten = .5 + .5 * hash(id * 1.7 + 4.2);
        c = mix(c, wc * shade * inten * blind * (glass ? .8 : .9) + sky * fres * .25, lit);
        c += (1. - lit) * win * (sky * .12 + alb * .015);

        // coloured floodlit crowns
        if (crown > .5 && !roof) {
          float k = smoothstep(top - 1.3, top - .05, vW.y);
          c += pal(seed * 3.7) * k * .42;
        }
        // LED corner trims on glass towers, colour flowing upward
        if (glass && seed > .55 && !roof) {
          vec2 sz = vec2(abs(N.x) > .5 ? vSize.z : vSize.x, vSize.y);
          float e = min(vUv.x, 1. - vUv.x) * sz.x;
          float trim = 1. - smoothstep(0., .035, e);
          c += pal(vW.y * .025 - uTime * .06 + seed) * trim * .9;
        }
        // Midtown billboards on the lower floors
        if (!glass && !roof && vW.z < -45. && vW.z > -125. && vW.y > .55 && vW.y < 2.6) {
          vec2 bc = vec2(across / 1.5, (vW.y - .55) / 2.05);
          vec2 bid = floor(bc), bf = fract(bc);
          float hasB = step(.62, hash(bid + seed * 5.3));
          float inB = step(.08, bf.x) * step(bf.x, .92) * step(.08, bf.y) * step(bf.y, .92);
          float hb = hash(bid + 9.1);
          vec3 bcol = mix(pal(hb + uTime * .03), pal(hb + .35 + uTime * .03), bf.y + .3 * sin(bf.x * 6. + uTime * (1. + hb)));
          float scan = .85 + .15 * sin(bf.y * 80.);
          c = mix(c, bcol * .75 * scan, hasB * inB);
        }
        if (roof) c = alb * .03 + (crown > .5 ? pal(seed * 3.7) * .05 : vec3(0.));
        gl_FragColor = vec4(applyFog(c, vDist, vW.y), 1.);
      }`,
  });
  const bMesh = new THREE.InstancedMesh(box, bMat, parts.length);
  const info = new Float32Array(parts.length * 4), sizes = new Float32Array(parts.length * 3), mtx = new THREE.Matrix4();
  parts.forEach((b, i) => {
    mtx.makeScale(b.w, b.h, b.d); mtx.setPosition(b.x, b.y, b.z); bMesh.setMatrixAt(i, mtx);
    info.set([b.seed, b.type, b.crown ? 1 : 0, b.y + b.h], i * 4); sizes.set([b.w, b.h, b.d], i * 3);
  });
  box.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  box.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 3));
  bMesh.frustumCulled = false;
  scene.add(bMesh);

  // ---------- ground ----------
  const vsWorld = /* glsl */`varying vec3 vW; varying float vDist; void main(){ vec4 wp = modelMatrix * vec4(position,1.); vW = wp.xyz; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
  const gMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uAve: { value: AVE }, uSt: { value: STREET } },
    vertexShader: vsWorld,
    fragmentShader: /* glsl */`
      uniform float uAve, uSt, uTime; varying vec3 vW; varying float vDist;
      ${fogGLSL}
      void main(){
        float ax = mod(vW.x, uAve), dAve = min(ax, uAve - ax);
        float sz = mod(vW.z, uSt), dSt = min(sz, uSt - sz);
        float onAve = step(dAve, ${(AVE_W / 2).toFixed(3)}), onSt = step(dSt, ${(ST_W / 2).toFixed(3)});
        float road = max(onAve, onSt);
        vec3 c = mix(vec3(.03, .028, .03), vec3(.012, .012, .015), road);
        float dash = step(.5, fract(vW.z * .8)) * smoothstep(.03, .0, dAve) * onAve;
        c += vec3(.6, .5, .2) * dash * .22;
        float pool = smoothstep(.55, 0., abs(dAve - ${(AVE_W / 2).toFixed(3)})) * (.55 + .45 * step(.5, fract(vW.z / 1.3)));
        c += vec3(1., .55, .22) * pool * .085;
        // wet-street sheen picking up traffic colour
        c += vec3(.9, .2, .15) * onAve * smoothstep(.9, .2, dAve) * .02 + vec3(.8, .8, .7) * onAve * .012;
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.);
      }`,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(xSpan * 2 + 2, zMax - zMin), gMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, (zMax + zMin) / 2);
  scene.add(ground);

  // ---------- rivers ----------
  const wMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uEdge: { value: xSpan + 1 } },
    vertexShader: vsWorld,
    fragmentShader: /* glsl */`
      uniform float uTime, uEdge; varying vec3 vW; varying float vDist;
      ${fogGLSL}
      ${hashGLSL}
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float shore = abs(vW.x) - uEdge;
        float ripple = n(vec2(vW.x * 3., vW.z * .35 + uTime * .4)) * n(vec2(vW.x * 9. + uTime, vW.z * 1.2));
        float refl = exp(-shore * .08) * smoothstep(.25, .75, ripple);
        float col = n(vec2(vW.z * .7, 3.));
        vec3 rc = mix(vec3(1., .68, .36), pal(col * 2.), step(.72, col));
        vec3 c = vec3(.01, .016, .03) + rc * refl * (.22 + step(.5, col) * .45) + vec3(.04, .035, .04) * exp(-shore * .2);
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.);
      }`,
  });
  [-1, 1].forEach((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(130, zMax - zMin + 260), wMat); w.rotation.x = -Math.PI / 2; w.position.set(s * (xSpan + 1 + 65), -0.05, (zMax + zMin) / 2); scene.add(w); });

  // ---------- points of light: street lamps, bridges, far shore ----------
  const lightPts = [], lightCol = [], lightSize = [];
  const addL = (x, y, z, c, s) => { lightPts.push(x, y, z); lightCol.push(...c); lightSize.push(s); };
  for (let ax = -xSpan; ax <= xSpan; ax += AVE) for (let z = zMin; z < zMax; z += 1.3) {
    addL(ax - AVE_W / 2 + 0.1, 0.45, z, [1, 0.58, 0.24], 34); addL(ax + AVE_W / 2 - 0.1, 0.45, z + 0.65, [1, 0.58, 0.24], 34);
  }
  const cables = [];
  const bridge = (zc, side, necklace) => {
    const x0 = side * (xSpan + 1), span = 118, deckY = 1.5, t1 = 0.28, t2 = 0.72, towerH = 13;
    const X = (u) => x0 + side * span * u;
    // towers
    [t1, t2].forEach((u) => [-0.7, 0.7].forEach((o) => { cables.push(X(u), 0, zc + o, X(u), towerH, zc + o); addL(X(u), towerH + 0.2, zc + o, [1, 0.2, 0.2], 60); }));
    cables.push(X(0), deckY, zc - 0.7, X(1), deckY, zc - 0.7, X(0), deckY, zc + 0.7, X(1), deckY, zc + 0.7);
    // main cables: catenary-like sag between towers, straight back-spans
    const cy = (u) => u < t1 ? deckY + (towerH - deckY) * (u / t1) : u > t2 ? deckY + (towerH - deckY) * ((1 - u) / (1 - t2)) : deckY + 1.2 + (towerH - deckY - 1.2) * Math.pow((u - 0.5) / (0.5 - t1), 2);
    [-0.7, 0.7].forEach((o) => {
      let px = X(0), py = deckY;
      for (let i = 1; i <= 120; i++) {
        const u = i / 120, x = X(u), y = cy(u);
        cables.push(px, py, zc + o, x, y, zc + o); px = x; py = y;
        if (i % 2 === 0) addL(x, y, zc + o, necklace, 26);
        if (i % 4 === 0) cables.push(x, y, zc + o, x, deckY, zc + o);
      }
    });
    for (let i = 0; i <= 80; i++) addL(X(i / 80), deckY + 0.15, zc, [1, 0.8, 0.5], 22);
  };
  bridge(-40, 1, [0.75, 0.9, 1]); bridge(-150, 1, [0.45, 0.85, 1]); bridge(-95, -1, [1, 0.82, 0.55]); bridge(-235, -1, [0.7, 0.6, 1]);
  // far shores
  for (let i = 0; i < (mobile ? 3000 : 7000); i++) {
    const side = Math.random() < 0.5 ? -1 : 1, x = side * (xSpan + 122 + Math.random() * 90), z = zMin - 60 + Math.random() * (zMax - zMin + 120);
    const tall = Math.random() < 0.12, y = tall ? Math.random() * 9 : Math.random() * 1.6;
    const c = Math.random() < 0.8 ? [1, 0.66 + Math.random() * 0.2, 0.35] : [0.75, 0.85, 1];
    addL(x, y + 0.1, z, c, 40 + Math.random() * 30);
  }
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lightPts, 3));
  lGeo.setAttribute('aC', new THREE.Float32BufferAttribute(lightCol, 3));
  lGeo.setAttribute('aS', new THREE.Float32BufferAttribute(lightSize, 1));
  const lights = new THREE.Points(lGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: /* glsl */`attribute vec3 aC; attribute float aS; uniform float uTime; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; float d = -mv.z;
        float tw = .85 + .15 * sin(uTime * 3. + position.x * 7. + position.z * 3.);
        vA = exp(-d * .012) * tw; vC = aC; gl_PointSize = aS / d; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vC * a * a * vA, 1.); }`,
  }));
  scene.add(lights);
  const cableGeo = new THREE.BufferGeometry(); cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  scene.add(new THREE.LineSegments(cableGeo, new THREE.LineBasicMaterial({ color: 0x3a4255, transparent: true, opacity: 0.55, fog: false })));

  // ---------- traffic ----------
  const CARS = mobile ? 600 : 1500;
  const pos = [], aT = [], aLane = [];
  for (let i = 0; i < CARS; i++) {
    const onAve = Math.random() < 0.78, dir = Math.random() < 0.5 ? 1 : -1;
    const fixed = onAve ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * (0.25 + Math.random() * 0.5)
                        : Math.round((zMin + Math.random() * (zMax - zMin)) / STREET) * STREET + dir * (0.08 + Math.random() * 0.14);
    const speed = (onAve ? 5 : 3) + Math.random() * 4, off = Math.random() * 600;
    for (let e = 0; e < 2; e++) { pos.push(0, 0, off); aT.push(e); aLane.push(onAve ? 1 : 0, fixed, 0.14, dir * speed); }
  }
  const AIR = mobile ? 260 : 700, levels = [7.5, 11, 15.5, 21];
  for (let i = 0; i < AIR; i++) {
    const alongZ = Math.random() < 0.72, dir = Math.random() < 0.5 ? 1 : -1;
    const y = alongZ ? levels[(Math.random() * 4) | 0] : (Math.random() < 0.5 ? 13 : 17.5);
    const fixed = alongZ ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * 0.35
                         : Math.round((zMin + Math.random() * (zMax - zMin)) / STREET) * STREET;
    const speed = 9 + Math.random() * 10, off = Math.random() * 600;
    for (let e = 0; e < 2; e++) { pos.push(0, 0, off); aT.push(2 + e); aLane.push(alongZ ? 1 : 0, fixed, y, dir * speed); }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  tg.setAttribute('aLane', new THREE.Float32BufferAttribute(aLane, 4));
  const traffic = new THREE.LineSegments(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...common, uL: { value: zMax - zMin }, uZ0: { value: zMin }, uX: { value: xSpan * 2 } },
    vertexShader: /* glsl */`
      attribute float aT; attribute vec4 aLane; uniform float uTime, uL, uZ0, uX; varying float vA; varying vec3 vC;
      void main(){
        float L = aLane.x > .5 ? uL : uX;
        float s = mod(position.z + uTime * aLane.w, L);
        float air = step(1.5, aT), head = aT - 2. * air;
        float along = s - (1. - head) * (.35 + abs(aLane.w) * .05) * (1. + air * 1.5) * sign(aLane.w);
        vec3 p = aLane.x > .5 ? vec3(aLane.y, aLane.z, uZ0 + along) : vec3(-uX * .5 + along, aLane.z, aLane.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vA = head * clamp(1. - (-mv.z) / (90. + air * 70.), 0., 1.);
        vC = air > .5 ? (aLane.w > 0. ? vec3(.35, .9, 1.) : vec3(1., .7, .32)) : (aLane.w > 0. ? vec3(1., .95, .85) : vec3(1., .12, .1));
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * vA * .9, 1.); }`,
  }));
  traffic.frustumCulled = false;
  scene.add(traffic);

  // ---------- holographic billboards facing the avenues ----------
  const holoSrc = parts.filter((b) => b.type !== 2 && b.y === 0 && b.h > 9).sort(() => Math.random() - 0.5).slice(0, mobile ? 14 : 34);
  const hGeo = new THREE.PlaneGeometry(1, 1);
  const hMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: /* glsl */`attribute float aSeed; varying vec2 vUv; varying float vSeed; varying float vDist;
      void main(){ vUv = uv; vSeed = aSeed; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vDist;
      ${hashGLSL}
      void main(){
        vec2 uv = vUv;
        float g = step(.985, hash(vec2(floor(uTime * 8.), vSeed)));
        uv.x += g * (hash(vec2(floor(uv.y * 20.), floor(uTime * 8.))) - .5) * .08;
        vec3 col = pal(vSeed * 5. + uv.y * .25 + uTime * .02);
        float frame = step(uv.x, .02) + step(.98, uv.x) + step(uv.y, .015) + step(.985, uv.y);
        vec2 cell = vec2(uv.x * 14., uv.y * 18.), id = floor(cell), f = fract(cell);
        float rowOn = step(.35, hash(vec2(id.y, vSeed * 9.)));
        float glyph = step(id.x, hash(vec2(id.y, vSeed * 3.)) * 14.) * step(.3, hash(id + floor(uTime * 1.5 + vSeed * 10.)))
                    * step(.15, f.x) * step(f.x, .85) * step(.25, f.y) * step(f.y, .75) * rowOn * step(uv.y, .78) * step(.4, uv.y);
        float header = step(.82, uv.y) * step(uv.y, .94) * step(.06, uv.x) * step(uv.x, .7);
        float bars = step(uv.y, .35) * step(.05, uv.x) * step(uv.x, .95) * step(.2, fract(uv.x * 16.))
                   * step(uv.y, .05 + .28 * (.5 + .5 * sin(floor(uv.x * 16.) * 1.7 + uTime * 1.3 + vSeed * 20.)));
        float scan = .75 + .25 * sin(uv.y * 240. - uTime * 6.);
        float flick = 1. - .5 * step(.93, hash(vec2(floor(uTime * 12.), vSeed)));
        float a = (.07 + frame * .7 + glyph * .45 + header * .6 + bars * .55) * scan * flick;
        gl_FragColor = vec4(col * a * exp(-vDist * .012) * .9, 1.);
      }`,
  });
  const hMesh = new THREE.InstancedMesh(hGeo, hMat, holoSrc.length);
  const hSeed = new Float32Array(holoSrc.length);
  const hq = new THREE.Quaternion(), he = new THREE.Euler(), hs = new THREE.Vector3(), hp = new THREE.Vector3();
  holoSrc.forEach((b, i) => {
    const sgn = b.x >= 0 ? 1 : -1, hw = Math.min(b.d * 0.92, 2.3), hh = Math.min(b.h * 0.32, 5.5);
    hp.set(b.x - sgn * (b.w / 2 + 0.05), b.h * 0.42 + hh * 0.25, b.z); he.set(0, -sgn * Math.PI / 2, 0); hq.setFromEuler(he); hs.set(hw, hh, 1);
    mtx.compose(hp, hq, hs); hMesh.setMatrixAt(i, mtx); hSeed[i] = Math.random();
  });
  hGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(hSeed, 1));
  hMesh.frustumCulled = false;
  scene.add(hMesh);

  // ---------- rooftop water towers ----------
  const roofs = parts.filter((b) => b.type === 0 && b.y === 0 && b.h > 1.5 && b.h < 7 && b.seed > 0.45).slice(0, mobile ? 250 : 700);
  const wtMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`varying vec3 vW; varying vec3 vN; varying float vDist; void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.); vW = wp.xyz; vN = normal; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vN; varying float vDist; ${fogGLSL}
      void main(){ float stave = .85 + .15 * step(.5, fract(atan(vN.z, vN.x) * 6.)); vec3 c = vec3(.07, .05, .04) * stave * (.5 + .5 * max(vN.y, 0.)) + vec3(1., .55, .25) * .02; gl_FragColor = vec4(applyFog(c, vDist, vW.y), 1.); }`,
  });
  const wtParts = [new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12).translate(0, 0.32, 0), new THREE.ConeGeometry(0.18, 0.14, 12).translate(0, 0.54, 0), new THREE.CylinderGeometry(0.12, 0.12, 0.17, 4, 1, true).translate(0, 0.085, 0)];
  wtParts.forEach((g) => {
    const im = new THREE.InstancedMesh(g, wtMat, roofs.length);
    roofs.forEach((b, i) => { mtx.makeTranslation(b.x + (b.seed - 0.5) * b.w * 0.5, b.h, b.z + (b.seed * 7 % 1 - 0.5) * b.d * 0.4); im.setMatrixAt(i, mtx); });
    im.frustumCulled = false; scene.add(im);
  });

  // ---------- searchlight beams ----------
  const tallest = parts.filter((b) => b.type !== 2).sort((a, b) => (b.y + b.h) - (a.y + a.h)).slice(0, 7);
  const beamGeo = new THREE.CylinderGeometry(3.4, 0.12, 80, 24, 1, true).translate(0, 40, 0);
  const beamCols = [[0.75, 0.88, 1], [0.35, 0.9, 1], [0.62, 0.52, 1], [1, 0.85, 0.6]];
  const beams = tallest.map((b, i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uCol: { value: new THREE.Vector3(...beamCols[i % 4]) } },
      vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH = position.y / 80.; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */`uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.); float a = edge * (1. - vH) * (1. - vH) * .085; gl_FragColor = vec4(uCol * a, 1.); }`,
    });
    const m = new THREE.Mesh(beamGeo, mat); m.position.set(b.x, b.y + b.h, b.z); m.userData.ph = Math.random() * 10; m.frustumCulled = false; scene.add(m); return m;
  });

  // ---------- sky: navy zenith, sodium-lit low clouds on the horizon, stars ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: common,
    vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFog; uniform float uTime; varying vec3 vD;
      ${hashGLSL}
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= .5; } return v; }
      void main(){
        float h = vD.y;
        vec3 zen = vec3(.01, .016, .045), hor = vec3(.22, .13, .09);
        vec3 c = mix(hor, zen, smoothstep(-.02, .45, h));
        vec2 uv = vec2(atan(vD.z, vD.x) * 3., h * 8.);
        float cl = smoothstep(.45, .8, fbm(uv + vec2(uTime * .01, 0.)));
        c += vec3(.35, .2, .14) * cl * smoothstep(.45, .02, h) * smoothstep(-.02, .05, h) * .45;
        c += vec3(.25, .12, .3) * cl * smoothstep(.6, .15, h) * smoothstep(.05, .2, h) * .15;
        c = mix(uFog, c, smoothstep(-.06, .04, h));
        vec2 g = vec2(atan(vD.z, vD.x) * 140., h * 280.);
        float st = step(.998, hash(floor(g))) * smoothstep(.2, .55, h) * (1. - cl);
        c += vec3(.8, .85, 1.) * st * .55;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  return {
    update(t, camPos) {
      uTime.value = t; if (camPos) sky.position.copy(camPos);
      beams.forEach((m) => { const ph = m.userData.ph; m.rotation.z = Math.sin(t * 0.16 + ph) * 0.5; m.rotation.x = Math.cos(t * 0.12 + ph * 1.3) * 0.35; });
    },
  };
}
