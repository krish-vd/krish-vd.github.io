import { makeAds } from './ads.js';
// Night-time Manhattan-style city: setback towers in stone and brick, glass skyscrapers with LED trims,
// coloured floodlit crowns, Midtown billboards, sodium streets, traffic, rivers, suspension bridges,
// a far shore and a city-lit sky.
export function buildCity(THREE, scene, { mobile, renderer }) {
  const uTime = { value: 0 };
  const ads = makeAds(THREE, renderer);
  const adU = { uLand: { value: ads.land }, uPort: { value: ads.port }, uTick: { value: ads.ticker }, uNL: { value: ads.NL }, uNP: { value: ads.NP }, uLC: { value: ads.LC }, uLR: { value: ads.LR }, uPC: { value: ads.PCOLS } };
  const adGLSL = /* glsl */`
    uniform sampler2D uLand, uPort, uTick; uniform float uNL, uNP, uLC, uLR, uPC;
    vec3 adLand(float a, vec2 uv){ uv = clamp(uv, .004, .996); float col = mod(a, uLC), row = floor(a / uLC); return texture2D(uLand, vec2((col + uv.x) / uLC, (uLR - 1. - row + uv.y) / uLR)).rgb; }
    vec3 adPort(float a, vec2 uv){ uv = clamp(uv, .004, .996); return texture2D(uPort, vec2((a + uv.x) / uPC, uv.y)).rgb; }
    float ledGrid(vec2 uv, vec2 res, float dist){ float near = clamp(1. - dist / 9., 0., 1.); return mix(1., .8 + .2 * smoothstep(.5, .15, length(fract(uv * res) - .5)), near); }`;
  const FOG = new THREE.Color(0.014, 0.019, 0.034);
  const common = { uTime, uFog: { value: FOG }, uDen: { value: 0.0135 } };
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
        let cx = bx0 + bw * (k + 0.5); const cz = (bz0 + bz1) / 2;
        let w = bw * (0.86 + Math.random() * 0.12); const d = (bz1 - bz0) * (0.8 + Math.random() * 0.18);
        const inTS = cz < -8 && cz > -62 && Math.abs(cx) < 7;   // Times Square: tall, screen-covered masonry
        if (inTS && Math.abs(cx) - w / 2 < 2.0) { const nw = Math.abs(cx) + w / 2 - 2.0; if (nw < 0.5) continue; w = nw; cx = Math.sign(cx) * (2.0 + nw / 2); }
        let h = 0.9 + Math.random() * 2.6 + cluster(cz, cx) * Math.pow(Math.random(), 1.3);
        if (Math.random() < 0.025) h += 10 + Math.random() * 12;
        if (inTS) h = Math.max(h, 6 + Math.random() * 9);
        const seed = Math.random(), glass = !inTS && h > 8 && Math.random() < 0.42;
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
  parts.push({ x: 0, z: -57, w: 1.5, d: 1.6, y: 0, h: 15, seed: 0.9995, type: 0, crown: true });
  parts.push({ x: 0, z: -57, w: 0.1, d: 0.1, y: 15, h: 3, seed: 0.9995, type: 2, crown: false });
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const bMat = new THREE.ShaderMaterial({
    uniforms: { ...common, ...adU },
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
      ${adGLSL}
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
        vec2 cs = (glass ? vec2(.13, .19) : vec2(.15, .21)) * (.85 + .3 * fract(seed * 5.31));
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
        vec3 sky = mix(vec3(.05, .065, .11), vec3(.01, .016, .04), clamp(R.y * 2.5, 0., 1.));
        float fres = pow(1. - max(dot(N, V), 0.), 3.);
        c += sky * fres * (glass ? 1.2 : .15);
        if (glass) c += alb * .12 * (1. - win);

        // windows with interior mapping: a 3D room behind every lit pane
        float r = hash(id + seed * 113.1 + floor(uTime / (12. + 40. * hash(id + seed * 3.3))) * .173);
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
          c += mix(vec3(1., .82, .56), pal(seed * 3.7), step(.86, fract(seed * 13.1))) * k * .3;
        }
        // LED corner trims on glass towers, colour flowing upward
        if (glass && seed > .9 && !roof) {
          vec2 sz = vec2(abs(N.x) > .5 ? vSize.z : vSize.x, vSize.y);
          float e = min(vUv.x, 1. - vUv.x) * sz.x;
          float trim = 1. - smoothstep(0., .035, e);
          c += vec3(.85, .9, 1.) * trim * .3;
        }
        // Midtown billboards on the lower floors
        if (false) {
          vec2 bc = vec2(across / 1.5, (vW.y - .55) / 2.05);
          vec2 bid = floor(bc), bf = fract(bc);
          float hasB = step(.62, hash(bid + seed * 5.3));
          float inB = step(.08, bf.x) * step(bf.x, .92) * step(.08, bf.y) * step(bf.y, .92);
          float hb = hash(bid + 9.1);
          vec3 bcol = mix(pal(hb + uTime * .03), pal(hb + .35 + uTime * .03), bf.y + .3 * sin(bf.x * 6. + uTime * (1. + hb)));
          float scan = .85 + .15 * sin(bf.y * 80.);
          c = mix(c, bcol * .75 * scan, hasB * inB);
        }
        // Times Square: the avenue walls between z -48 and -12 are wrapped in giant animated screens
        float fogMul = 1.;
        float facesAve = step(.5, -N.x * sign(vW.x)) * step(abs(vW.x), 4.8) + step(.5, N.z) * step(abs(vW.x), 6.);
        bool ots = seed > .999;   // One Times Square: screens on every face
        float tsZone = ots ? (roof ? 0. : 1.) : step(-62., vW.z) * step(vW.z, -8.) * min(facesAve, 1.) * (roof ? 0. : 1.) * step(.35, hash(vec2(seed * 41.3, N.x * 5. + N.z * 9.)));
        if (tsZone > .5) {
          float faceW = abs(N.x) > .5 ? vSize.z : vSize.x;
          float fseed = hash(vec2(seed * 91.7, N.x * 3. + N.z * 7.));
          float base = top - vSize.y, y0 = max(.55, base + .12);
          float lx = vUv.x * faceW, ly = vW.y;
          float yy = y0, isP = 0., col = 0., rowI = 0.; bool hit = false; vec2 pf = vec2(0.);
          float cH = faceW * .5625, cTop = top - .3, hasCrown = ots ? 0. : step(5.5, vSize.y) * step(.25, fseed);
          if (hasCrown > .5 && ly > cTop - cH && ly < cTop) { hit = true; pf = vec2(vUv.x, (ly - (cTop - cH)) / cH); col = 9.; rowI = 9.; }
          float y1 = hasCrown > .5 ? cTop - cH - .5 : top - .22;
          float maxRows = ots ? 6. : 2. + floor(fseed * 3.), gapM = ots ? .12 : 1.;
          for (int r = 0; r < 6; r++) {
            if (hit || float(r) >= maxRows) break;
            float rk = hash(vec2(float(r), fseed * 13.));
            float pr = ots ? 0. : step(.62, rk);
            float n = pr > .5 ? max(1., floor(faceW / .95)) : (ots ? 1. : max(1., floor(faceW / (1.6 + rk * 1.2))));
            float pw = faceW / n, ph = pr > .5 ? pw * 1.7778 : pw * .5625;
            if (yy + ph > y1) break;
            if (ly >= yy && ly < yy + ph) { hit = true; pf = vec2(fract(lx / pw), (ly - yy) / ph); col = floor(lx / pw); isP = pr; rowI = float(r); }
            yy += ph + (.45 + rk * .9) * gapM;
          }
          if (hit) {
            float hs = hash(vec2(col, rowI) + fseed * 17.3);
            float bez = step(.02, pf.x) * step(pf.x, .98) * step(.03, pf.y) * step(pf.y, .97);
            // coordinated rotation per facade: neighbours are always offset by distinct steps, so no repeats
            float per = 8. + fseed * 5., tt = uTime / per + fseed * 10. + rowI * .13 + col * .07, f = fract(tt);
            float slot = rowI * 5. + col * 3. + floor(fseed * 97.);
            vec2 uv = (pf - .5) / vec2(.96, .94) + .5, zuv = .5 + (uv - .5) * (1. - .035 * f);
            vec3 sc;
            if (isP > .5) { float a0 = mod(floor(tt) + slot, uNP), a1 = mod(a0 + 1., uNP); sc = mix(adPort(a0, zuv), adPort(a1, uv), smoothstep(.94, 1., f)) * ledGrid(uv, vec2(90., 160.), vDist); }
            else { float a0 = mod(floor(tt) + slot, uNL), a1 = mod(a0 + 1., uNL); sc = mix(adLand(a0, zuv), adLand(a1, uv), smoothstep(.94, 1., f)) * ledGrid(uv, vec2(160., 90.), vDist); }
            float frame = (1. - bez) * step(.6, hs);                    // thin LED frame trim on some screens
            c = mix(vec3(.006), sc * (.8 + .2 * hs), bez) + pal(hs * 2.) * frame * .35;
            fogMul = .45;
          }
        }
        // Times Square style LED news tickers wrapped around a few Midtown towers
        if (!glass && !roof && seed > .3 && seed < .4 && vW.z < -8. && vW.z > -62. && vW.y > 3.05 && vW.y < 3.45) {
          float dirs = (N.x + N.z) > 0. ? 1. : -1.;
          float u = fract((across * dirs + uTime * 1.3) / 25.6), gy = (vW.y - 3.05) / .4;
          c = texture2D(uTick, vec2(u, gy)).rgb * 1.15 + vec3(.01);
        }
        if (!roof && type < 1.5 && vW.y > .06 && vW.y < .46) {
          float sid = floor(across / .5), sfx = fract(across / .5), sfy = (vW.y - .06) / .4;
          float shop = step(.06, sfx) * step(sfx, .94) * step(.1, sfy) * step(sfy, .92);
          float on = step(.35, hash(vec2(sid, seed * 5.)));
          vec3 sc2 = mix(vec3(1., .78, .5), vec3(.9, .95, 1.), step(.75, hash(vec2(sid, 3.1)))) * (.5 + .4 * hash(vec2(sid, 7.)));
          c = mix(c, sc2 * (tsZone > .5 ? 1.2 : .7), shop * on);
        }
        if (roof) c = alb * .03 + (crown > .5 ? pal(seed * 3.7) * .05 : vec3(0.));
        gl_FragColor = vec4(applyFog(c, vDist * fogMul, vW.y), 1.);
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
        float sz = mod(vW.z - (${zMin.toFixed(1)}), uSt), dSt = min(sz, uSt - sz);
        float onAve = step(dAve, ${(AVE_W / 2).toFixed(3)}), onSt = step(dSt, ${(ST_W / 2).toFixed(3)});
        float road = max(onAve, onSt);
        vec3 c = mix(vec3(.03, .028, .03), vec3(.012, .012, .015), road);
        float dash = step(.5, fract(vW.z * .8)) * smoothstep(.03, .0, dAve) * onAve;
        c += vec3(.6, .5, .2) * dash * .22;
        float pool = smoothstep(.55, 0., abs(dAve - ${(AVE_W / 2).toFixed(3)})) * (.55 + .45 * step(.5, fract(vW.z / 1.3)));
        c += vec3(1., .55, .22) * pool * .085;
        // wet-street sheen picking up traffic colour
        c += vec3(.9, .2, .15) * onAve * smoothstep(.9, .2, dAve) * .02 + vec3(.8, .8, .7) * onAve * .012;
        // sidewalks along the avenues, with a curb line
        float walk = onAve * step(.64, dAve);
        c = mix(c, vec3(.034, .032, .034) + vec3(.02) * smoothstep(.02, 0., abs(dAve - .64)), walk);
        float bow = step(-62., vW.z) * step(vW.z, -8.) * step(.95, abs(vW.x)) * (1. - step(2., abs(vW.x)));
        vec2 tl = abs(fract(vW.xz * 2.5) - .5);
        c = mix(c, vec3(.045, .042, .045) + vec3(.015) * step(.46, max(tl.x, tl.y)), bow);
        // colour spill from the Times Square screens onto the street
        float ts = smoothstep(-58., -44., vW.z) * smoothstep(-2., -16., vW.z) * smoothstep(5.5, 1., abs(vW.x));
        c += mix(vec3(1., .3, .75), vec3(.3, .75, 1.), .5 + .5 * sin(uTime * .7 + vW.z * .3)) * ts * (.12 + .04 * sin(uTime * 2. + vW.z));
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
    const fixed = onAve ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * (0.2 + Math.random() * 0.35)
                        : (zMin + Math.round(Math.random() * (zMax - zMin) / STREET) * STREET) + dir * (0.08 + Math.random() * 0.14);
    const speed = (onAve ? 5 : 3) + Math.random() * 4, off = Math.random() * 600;
    for (let e = 0; e < 2; e++) { pos.push(0, 0, off); aT.push(e); aLane.push(onAve ? 1 : 0, fixed, 0.14, dir * speed); }
  }
  const AIR = 0, levels = [7.5, 11, 15.5, 21];
  for (let i = 0; i < AIR; i++) {
    const alongZ = Math.random() < 0.72, dir = Math.random() < 0.5 ? 1 : -1;
    const y = alongZ ? levels[(Math.random() * 4) | 0] : (Math.random() < 0.5 ? 13 : 17.5);
    const fixed = alongZ ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * 0.35
                         : (zMin + Math.round(Math.random() * (zMax - zMin) / STREET) * STREET);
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
        if (aLane.x > .5 && abs(aLane.y) < 1.5) p.x += sign(aLane.y) * 1.15 * smoothstep(3., 1., abs(p.z + 57.));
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
  hMesh.frustumCulled = false; // holograms retired for a realistic city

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
  const tallest = parts.filter((b) => b.type !== 2).sort((a, b) => (b.y + b.h) - (a.y + a.h)).slice(0, 2);
  const beamGeo = new THREE.CylinderGeometry(3.4, 0.12, 80, 24, 1, true).translate(0, 40, 0);
  const beamCols = [[0.75, 0.88, 1], [0.35, 0.9, 1], [0.62, 0.52, 1], [1, 0.85, 0.6]];
  const beams = tallest.map((b, i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uCol: { value: new THREE.Vector3(...beamCols[i % 4]) } },
      vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH = position.y / 80.; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */`uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.); float a = edge * (1. - vH) * (1. - vH) * .045; gl_FragColor = vec4(uCol * a, 1.); }`,
    });
    const m = new THREE.Mesh(beamGeo, mat); m.position.set(b.x, b.y + b.h, b.z); m.userData.ph = Math.random() * 10; m.frustumCulled = false; scene.add(m); return m;
  });

  // ---------- cars and yellow cabs (instanced bodies driving on the right) ----------
  const NCAR = mobile ? 220 : 560;
  const carGeo = new THREE.BoxGeometry(0.13, 0.09, 0.28); carGeo.translate(0, 0.07, 0);
  const cLane = new Float32Array(NCAR * 4), cMisc = new Float32Array(NCAR * 2);
  for (let i = 0; i < NCAR; i++) {
    const onAve = Math.random() < 0.8, dir = Math.random() < 0.5 ? 1 : -1;
    const fixed = onAve ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * (0.2 + Math.random() * 0.35)
                        : (zMin + Math.round(Math.random() * (zMax - zMin) / STREET) * STREET) + dir * (0.1 + Math.random() * 0.12);
    cLane.set([onAve ? 1 : 0, fixed, (onAve ? 3.5 : 2.2) + Math.random() * 3, dir], i * 4);
    cMisc.set([Math.random() * 600, Math.random() < 0.55 ? 1 : 0], i * 2);
  }
  carGeo.setAttribute('aLane', new THREE.InstancedBufferAttribute(cLane, 4));
  carGeo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(cMisc, 2));
  const carMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uL: { value: zMax - zMin }, uZ0: { value: zMin }, uX: { value: xSpan * 2 } },
    vertexShader: /* glsl */`
      attribute vec4 aLane; attribute vec2 aMisc; uniform float uTime, uL, uZ0, uX;
      varying vec3 vN; varying vec3 vLocal; varying float vTaxi; varying float vDist;
      void main(){
        float L = aLane.x > .5 ? uL : uX;
        float s = mod(aMisc.x + uTime * aLane.z * aLane.w, L);
        vec3 lp = position, n = normal, base;
        if (aLane.x > .5) { base = vec3(aLane.y, 0., uZ0 + s); if (aLane.w < 0.) { lp.z = -lp.z; n.z = -n.z; } }
        else { base = vec3(-uX * .5 + s, 0., aLane.y); lp = vec3(lp.z * sign(aLane.w), lp.y, lp.x); n = vec3(n.z * sign(aLane.w), n.y, n.x); }
        if (aLane.x > .5 && abs(aLane.y) < 1.5) base.x += sign(aLane.y) * 1.15 * smoothstep(3., 1., abs(base.z + 57.));
        vLocal = position; vN = n; vTaxi = aMisc.y;
        vec4 mv = viewMatrix * vec4(base + lp, 1.); vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vLocal; varying float vTaxi; varying float vDist;
      ${fogGLSL}
      void main(){
        vec3 body = vTaxi > .5 ? vec3(.95, .66, .08) : vec3(.06, .065, .08);
        vec3 c = body * (.22 + .3 * max(vN.y, 0.)) + vec3(1., .5, .2) * .04;
        float lamp = step(.05, vLocal.y) * step(vLocal.y, .09) * step(.025, abs(vLocal.x));
        c += vec3(1., .95, .8) * step(.135, vLocal.z) * lamp * 2. + vec3(1., .08, .05) * step(vLocal.z, -.135) * lamp * 1.6;
        if (vTaxi > .5 && vLocal.y > .11 && abs(vLocal.z) < .05 && abs(vLocal.x) < .04) c += vec3(1., .85, .45) * .9;
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.);
      }`,
  });
  const cars = new THREE.InstancedMesh(carGeo, carMat, NCAR);
  cars.frustumCulled = false; scene.add(cars);

  // ---------- crowds on the Times Square sidewalks ----------
  const NPPL = mobile ? 420 : 1100;
  const pplGeo = new THREE.BoxGeometry(0.045, 0.16, 0.045); pplGeo.translate(0, 0.08, 0);
  const pplA = new Float32Array(NPPL * 4);
  for (let i = 0; i < NPPL; i++) { const side = Math.random() < 0.5 ? -1 : 1; pplA.set([side * (1.0 + Math.random() * 0.95), Math.random() * 44, (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.22), Math.random()], i * 4); }
  pplGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(pplA, 4));
  const ppl = new THREE.InstancedMesh(pplGeo, new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`attribute vec4 aP; uniform float uTime; varying vec3 vN; varying float vS; varying float vDist; varying float vH;
      void main(){ vec3 p = position; p.y *= .85 + aP.w * .3; p.y += abs(sin(uTime * 7. + aP.w * 40.)) * .008;
        vec3 wp = vec3(aP.x, 0., -52. + mod(aP.y + uTime * aP.z, 44.)) + p;
        vN = normal; vS = aP.w; vH = position.y; vec4 mv = viewMatrix * vec4(wp, 1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vN; varying float vS; varying float vDist; varying float vH; ${fogGLSL} ${hashGLSL}
      void main(){ vec3 c = vec3(.018, .017, .02) + pal(vS * 3.) * .22 * (.4 + .6 * abs(vN.x)) * smoothstep(.0, .16, vH) + vec3(1., .7, .45) * .05 * step(.5, vN.y);
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.); }`,
  }), NPPL);
  ppl.frustumCulled = false; scene.add(ppl);

  // ---------- slow, cab-heavy traffic through Times Square ----------
  const NCAB = mobile ? 70 : 150;
  const cabGeo = carGeo.clone();
  const cabLane = new Float32Array(NCAB * 4), cabMisc = new Float32Array(NCAB * 2);
  for (let i = 0; i < NCAB; i++) { const dir = Math.random() < 0.5 ? 1 : -1; cabLane.set([1, -dir * (0.2 + Math.random() * 0.35), 0.8 + Math.random() * 1.6, dir], i * 4); cabMisc.set([Math.random() * 44, Math.random() < 0.8 ? 1 : 0], i * 2); }
  cabGeo.setAttribute('aLane', new THREE.InstancedBufferAttribute(cabLane, 4));
  cabGeo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(cabMisc, 2));
  const cabMat = carMat.clone(); cabMat.uniforms.uTime = uTime; cabMat.uniforms.uFog = common.uFog; cabMat.uniforms.uDen = common.uDen;
  cabMat.uniforms.uL.value = 44; cabMat.uniforms.uZ0.value = -52;
  const cabs = new THREE.InstancedMesh(cabGeo, cabMat, NCAB); cabs.frustumCulled = false; scene.add(cabs);

  // ---------- steam rising from street vents ----------
  const VENTS = mobile ? 16 : 42, PER = 26, vPos = [], vR = [];
  for (let v = 0; v < VENTS; v++) {
    const ax = Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE + (Math.random() - 0.5) * 1.1, z = zMin + 30 + Math.random() * (zMax - zMin - 40);
    for (let k = 0; k < PER; k++) { vPos.push(ax, 0, z); vR.push(Math.random(), Math.random()); }
  }
  const stGeo = new THREE.BufferGeometry();
  stGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
  stGeo.setAttribute('aR', new THREE.Float32BufferAttribute(vR, 2));
  const steam = new THREE.Points(stGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: /* glsl */`attribute vec2 aR; uniform float uTime; varying float vA;
      void main(){ float t = fract(uTime * .11 + aR.x);
        vec3 p = position + vec3((aR.y - .5) * t * .9 + sin(uTime * .6 + aR.x * 9.) * .12 * t, t * 1.9, cos(aR.y * 20.) * t * .4);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vA = sin(t * 3.14159) * .085 * clamp(1. - (-mv.z) / 80., 0., 1.); gl_PointSize = (50. + t * 210.) / -mv.z; }`,
    fragmentShader: /* glsl */`varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vec3(1., .82, .66) * a * vA, 1.); }`,
  }));
  steam.frustumCulled = false; scene.add(steam);

  // ---------- emergency vehicles with red/blue strobes ----------
  const EM = 4, emPos = [], emA = [];
  for (let i = 0; i < EM; i++) {
    const dir = i % 2 ? 1 : -1, x = (i < 2 ? 0 : (i === 2 ? 2 : -2) * AVE) - dir * 0.55, off = Math.random() * 300;
    for (let side = 0; side < 2; side++) { emPos.push(x + (side - 0.5) * 0.08, 0.17, off); emA.push(dir * (13 + i * 2), side); }
  }
  const emGeo = new THREE.BufferGeometry();
  emGeo.setAttribute('position', new THREE.Float32BufferAttribute(emPos, 3));
  emGeo.setAttribute('aE', new THREE.Float32BufferAttribute(emA, 2));
  const emergency = new THREE.Points(emGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...common, uL: { value: zMax - zMin }, uZ0: { value: zMin } },
    vertexShader: /* glsl */`attribute vec2 aE; uniform float uTime, uL, uZ0; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; p.z = uZ0 + mod(position.z + uTime * aE.x, uL); if (abs(p.x) < 1.5) p.x += sign(p.x) * 1.15 * smoothstep(3., 1., abs(p.z + 57.));
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float ph = step(0., sin(uTime * 18. + aE.y * 3.14159)) * step(0., sin(uTime * 4.));
        vC = aE.y > .5 ? vec3(.2, .4, 1.) : vec3(1., .1, .1); vA = (.25 + ph) * clamp(1. - (-mv.z) / 120., 0., 1.);
        gl_PointSize = 90. / -mv.z; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vC * a * a * vA * 1.6, 1.); }`,
  }));
  emergency.frustumCulled = false; scene.add(emergency);

  // ---------- news helicopters circling Midtown with searchlights ----------
  const heliLightGeo = new THREE.BufferGeometry();
  heliLightGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  heliLightGeo.setAttribute('aK', new THREE.Float32BufferAttribute([0, 1, 0, 1], 1));
  const heliLights = new THREE.Points(heliLightGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: /* glsl */`attribute float aK; uniform float uTime; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float b = aK > .5 ? step(.92, fract(uTime * .9 + position.x)) : pow(.5 + .5 * sin(uTime * 3.), 6.);
        vC = aK > .5 ? vec3(1.) : vec3(1., .15, .1); vA = .15 + b * 1.4; gl_PointSize = 120. / -mv.z; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vC * a * a * vA, 1.); }`,
  }));
  heliLights.frustumCulled = false; scene.add(heliLights);
  const coneGeo = new THREE.CylinderGeometry(0.15, 2.6, 30, 20, 1, true).translate(0, -15, 0);
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vH; void main(){ vH = -position.y / 30.; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`varying vec3 vN; varying vec3 vV; varying float vH; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(vec3(.85, .92, 1.) * e * (1. - vH * .6) * .07, 1.); }`,
  });
  const helis = [0, 1].map((k) => {
    const cone = new THREE.Mesh(coneGeo, coneMat); cone.frustumCulled = false; scene.add(cone);
    const cx = k ? 8 : -6, cz = k ? -95 : -60, r = k ? 22 : 16, y = k ? 28 : 23, sp = k ? -0.05 : 0.07;
    return (t) => {
      const a = t * sp + k * 2.2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const arr = heliLightGeo.attributes.position.array;
      arr.set([x, y, z, x + 0.25, y + 0.1, z], k * 6);
      cone.position.set(x, y - 0.3, z);
      cone.rotation.set(Math.sin(t * 0.4 + k) * 0.35, 0, Math.cos(t * 0.33 + k) * 0.35);
    };
  });

  // ---------- Times Square: stacked screens at every corner, facing the oncoming camera ----------
  // blade signs bolted to the front-line Times Square buildings, projecting over the paving toward the camera
  const tsList = [];
  parts.forEach((b) => {
    if (b.type !== 0 || b.y !== 0 || b.z > -8 || b.z < -62 || Math.abs(b.x) > 7 || b.seed > 0.999) return;
    const inner = Math.abs(b.x) - b.w / 2; if (inner > 2.4 || Math.random() < 0.45) return;
    const side = Math.sign(b.x), w = 0.46 + Math.random() * 0.14, h = w * 1.7778;
    tsList.push({ x: side * (inner - w / 2 - 0.03), y: 1.3 + Math.random() * Math.max(0.5, Math.min(5, b.h - 2.5)), z: b.z + (Math.random() - 0.5) * Math.max(0, b.d - 0.7), w, h, portrait: true });
  });
  const tsGeo = new THREE.PlaneGeometry(1, 1);
  const tsSeed = new Float32Array(tsList.length), tsKind = new Float32Array(tsList.length);
  const tsMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...common, ...adU },
    vertexShader: /* glsl */`attribute float aSeed; attribute float aKind; varying vec2 vUv; varying float vSeed; varying float vKind; varying float vDist; varying float vY;
      void main(){ vUv = uv; vSeed = aSeed; vKind = aKind; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vY = wp.y; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vKind; varying float vDist; varying float vY;
      ${fogGLSL}
      ${hashGLSL}
      ${adGLSL}
      void main(){
        float back = gl_FrontFacing ? 0. : 1.;
        float hs = fract(vSeed + back * .37), per = 6. + hs * 6., tt = uTime / per + hs * 10., f = fract(tt);
        vec2 suv = vec2(back > .5 ? 1. - vUv.x : vUv.x, vUv.y);
        float bez = step(.04, suv.x) * step(suv.x, .96) * step(.025, suv.y) * step(suv.y, .975);
        vec2 uv = (suv - .5) / vec2(.92, .95) + .5, zuv = .5 + (uv - .5) * (1. - .04 * f);
        vec3 sc;
        if (vKind > .5) { float a0 = mod(floor(tt) + floor(hs * 23.), uNP), a1 = mod(a0 + 1., uNP); sc = mix(adPort(a0, zuv), adPort(a1, uv), smoothstep(.94, 1., f)); sc *= ledGrid(uv, vec2(90., 160.), vDist); }
        else { float a0 = mod(floor(tt) + floor(hs * 37.), uNL), a1 = mod(a0 + 1., uNL); sc = mix(adLand(a0, zuv), adLand(a1, uv), smoothstep(.94, 1., f)); sc *= ledGrid(uv, vec2(160., 90.), vDist); }
        float sweep = smoothstep(.06, 0., abs(fract(uTime * .07 + hs) * 2.6 - .8 - (uv.x + uv.y) * .5)) * .12;
        vec3 c = mix(vec3(.008), sc * (.82 + .18 * hs) + sweep, bez);
        gl_FragColor = vec4(applyFog(c, vDist * .45, vY), 1.);
      }`,
  });
  const tsMesh = new THREE.InstancedMesh(tsGeo, tsMat, tsList.length);
  const tsQ = new THREE.Quaternion(), tsS = new THREE.Vector3(), tsP = new THREE.Vector3();
  tsList.forEach((b, i) => { tsP.set(b.x, b.y, b.z); tsS.set(b.w, b.h, 1); mtx.compose(tsP, tsQ, tsS); tsMesh.setMatrixAt(i, mtx); tsSeed[i] = Math.random(); tsKind[i] = b.portrait ? 1 : 0; });
  tsGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(tsSeed, 1));
  tsGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(tsKind, 1));
  tsMesh.frustumCulled = false;
  scene.add(tsMesh);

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
        // clear night: near-black navy overhead, deep midnight blue at the horizon
        vec3 zen = vec3(.003, .005, .014), hor = vec3(.028, .042, .078);
        vec3 c = mix(hor, zen, smoothstep(-.02, .5, h));
        vec2 uv = vec2(atan(vD.z, vD.x) * 3., h * 8.);
        float cl = smoothstep(.55, .85, fbm(uv + vec2(uTime * .008, 0.)));
        c += vec3(.02, .026, .04) * cl * smoothstep(.5, .05, h) * smoothstep(-.02, .06, h);
        c = mix(uFog, c, smoothstep(-.06, .04, h));
        // stars, two sizes, gently twinkling
        vec2 g = vec2(atan(vD.z, vD.x) * 160., h * 320.);
        float r1 = hash(floor(g)), st = step(.9955, r1) * smoothstep(.06, .4, h) * (1. - cl * .8);
        st *= .55 + .45 * sin(uTime * (1. + r1 * 3.) + r1 * 60.);
        vec2 g2 = vec2(atan(vD.z, vD.x) * 60., h * 120.);
        float st2 = step(.9985, hash(floor(g2) + 7.)) * smoothstep(.1, .45, h);
        c += vec3(.8, .86, 1.) * (st * .7 + st2 * 1.1);
        // moon with a soft halo
        vec3 md = normalize(vec3(-.45, .38, -1.));
        float mdot = dot(vD, md);
        c += vec3(.95, .93, .85) * smoothstep(.99955, .9997, mdot) * 1.6 + vec3(.2, .24, .34) * pow(max(mdot, 0.), 240.) * .5;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  sky.renderOrder = -1;
  scene.add(sky);

  return {
    update(t, camPos) {
      uTime.value = t; if (camPos) sky.position.copy(camPos);
      helis.forEach((h) => h(t)); heliLightGeo.attributes.position.needsUpdate = true;
      beams.forEach((m) => { const ph = m.userData.ph; m.rotation.z = Math.sin(t * 0.16 + ph) * 0.5; m.rotation.x = Math.cos(t * 0.12 + ph * 1.3) * 0.35; });
    },
  };
}
