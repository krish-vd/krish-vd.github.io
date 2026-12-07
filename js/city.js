import { makeAds } from './ads.js?v=20261207zd';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
    vec3 adLandBlur(float a, vec2 uv, float b){ uv = clamp(uv, .004, .996); float col = mod(a, uLC), row = floor(a / uLC); return texture2D(uLand, vec2((col + uv.x) / uLC, (uLR - 1. - row + uv.y) / uLR), b).rgb; }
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
        if (inTS) h = Math.max(h, 9 + Math.random() * 14);
        // a ring of skyscrapers around Times Square, several rising past the roof terrace
        const dTS = Math.hypot(cx, (cz + 57) * 0.7);
        if (!inTS && dTS > 5 && dTS < 30 && Math.random() < 0.38) h = Math.max(h, 15 + Math.random() * 24);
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
  parts.push({ x: 0, z: -57, w: 1.7, d: 2.2, y: 0, h: 30, seed: 0.9995, type: 0, crown: true });
  parts.push({ x: 0.7, z: -57.95, w: 0.08, d: 0.08, y: 30, h: 3, seed: 0.9995, type: 2, crown: false });   // mast in the far corner, clear of the skylight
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
        if (seed > .999 && N.z > .5 && abs(vW.x) < .31 && vW.y < .5) discard;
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
        float tsZone = ots ? (roof ? 0. : 1.) : step(-62., vW.z) * step(vW.z, -8.) * min(facesAve, 1.) * (roof ? 0. : 1.) * step(mix(.4, .82, smoothstep(-36., -18., vW.z)), hash(vec2(seed * 41.3, N.x * 5. + N.z * 9.)));   // dense at the heart of the square, thinning to the south
        if (tsZone > .5) {
          float faceW = abs(N.x) > .5 ? vSize.z : vSize.x;
          float fseed = hash(vec2(seed * 91.7, N.x * 3. + N.z * 7.));
          float base = top - vSize.y, y0 = ots ? .86 : max(.55, base + .12);
          float lx = vUv.x * faceW, ly = vW.y;
          float yy = y0, isP = 0., col = 0., rowI = 0.; bool hit = false; vec2 pf = vec2(0.);
          float cH = faceW * .5625, cTop = top - .3, hasCrown = ots ? 0. : step(5.5, vSize.y) * step(.72, fseed);
          if (hasCrown > .5 && ly > cTop - cH && ly < cTop) { hit = true; pf = vec2(vUv.x, (ly - (cTop - cH)) / cH); col = 9.; rowI = 9.; }
          float y1 = hasCrown > .5 ? cTop - cH - .5 : top - .22;
          float maxRows = ots ? 6. : 1. + floor(fseed * 3.), gapM = ots ? .12 : 1.;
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
            float dip = 1. - .85 * (smoothstep(.95, .97, f) - smoothstep(.97, .99, f));   // clean cut between ads, like a real LED board
            if (isP > .5) { float a0 = mod(floor(tt) + slot, uNP), a1 = mod(a0 + 1., uNP); sc = mix(adPort(a0, zuv), adPort(a1, uv), step(.97, f)) * dip * ledGrid(uv, vec2(90., 160.), vDist); }
            else { float a0 = mod(floor(tt) + slot, uNL), a1 = mod(a0 + 1., uNL); sc = mix(adLand(a0, zuv), adLand(a1, uv), step(.97, f)) * dip * ledGrid(uv, vec2(160., 90.), vDist); }
            float frame = (1. - bez) * step(.6, hs);                    // thin LED frame trim on some screens
            c = mix(vec3(.006), sc * (.8 + .2 * hs), bez) + pal(hs * 2.) * frame * .35;
            fogMul = .45;
          }
        }
        // Times Square style LED news tickers wrapped around a few Midtown towers
        if (!glass && !roof && seed > .3 && seed < .4 && vW.z < -8. && vW.z > -62. && vW.y > 3.05 && vW.y < 3.45) {
          float dirs = (N.x + N.z) > 0. ? 1. : -1.;
          float u = fract((across * dirs + uTime * .28) / 25.6), gy = (vW.y - 3.05) / .4;
          float housing = step(.1, gy) * step(gy, .9);
          c = mix(vec3(.012), texture2D(uTick, vec2(u, gy)).rgb * 1.15 * ledGrid(vec2(u, gy), vec2(1300., 22.), vDist) + vec3(.008), housing);
          fogMul = .6;
        }
        if (!roof && type < 1.5 && vW.y > .06 && vW.y < .46) {
          float sid = floor(across / .5), sfx = fract(across / .5), sfy = (vW.y - .06) / .4;
          float shop = step(.06, sfx) * step(sfx, .94) * step(.1, sfy) * step(sfy, .92);
          float on = step(.35, hash(vec2(sid, seed * 5.)));
          vec3 sc2 = mix(vec3(1., .78, .5), vec3(.9, .95, 1.), step(.75, hash(vec2(sid, 3.1)))) * (.5 + .4 * hash(vec2(sid, 7.)));
          float mull = step(.06, abs(fract(sfx * 3.) - .5) * 2.) * step(.04, abs(fract(sfy * 1.6) - .5) * 2.);
          sc2 *= (.75 + .35 * sfy) * mull;
          c = mix(c, sc2 * (tsZone > .5 ? 1.2 : .7), shop * on);
        }
        if (!roof && type < 1.5 && vW.y > .47 && vW.y < .6 && step(-62., vW.z) * step(vW.z, -8.) > .5) {
          float sid = floor(across / .5), fx = fract(across / .5), fy = (vW.y - .47) / .13;
          float has = step(.3, hash(vec2(sid, seed * 3.)));
          float letters = step(.38, hash(vec2(floor(across * 34.), sid))) * step(.25, fy) * step(fy, .75) * step(.1, fx) * step(fx, .9);
          vec3 sg = pal(hash(vec2(sid, 2.7)) * 5.);
          c = mix(c, vec3(.01) + sg * (.12 + letters * 1.4), has * step(.04, fx) * step(fx, .96));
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
    uniforms: { ...common, ...adU, uAve: { value: AVE }, uSt: { value: STREET } },
    vertexShader: vsWorld,
    fragmentShader: /* glsl */`
      uniform float uAve, uSt, uTime; varying vec3 vW; varying float vDist;
      ${fogGLSL}
      ${hashGLSL}
      ${adGLSL}
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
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
        // zebra crosswalks across the avenues at every corner
        float cwBand = onAve * (1. - onSt) * step(dSt, ${(ST_W / 2 + 0.17).toFixed(3)}) * step(${(ST_W / 2 + 0.05).toFixed(3)}, dSt) * (1. - walk);
        c += vec3(.75, .74, .7) * .075 * step(.5, fract(vW.x * 13.)) * cwBand;
        // colour spill from the Times Square screens onto the street
        float ts = smoothstep(-64., -50., vW.z) * smoothstep(-2., -12., vW.z) * smoothstep(5.5, 1., abs(vW.x));
        c += mix(vec3(1., .3, .75), vec3(.3, .75, 1.), .5 + .5 * sin(uTime * .7 + vW.z * .3)) * ts * (.06 + .02 * sin(uTime * 2. + vW.z));
        // wet asphalt: reflect the real screens on the facades (ray to the facade plane, blurred ad lookup)
        vec3 V = normalize(vW - cameraPosition), R = reflect(V, vec3(0., 1., 0.));
        float wet = smoothstep(.3, .62, vn(vW.xz * 1.7) * .65 + vn(vW.xz * 6.) * .35) * .75 + .25;
        float fres = pow(1. - clamp(-V.y, 0., 1.), 4.);
        float rip = (vn(vW.xz * 40. + uTime * .3) - .5) * .06;
        if (ts > .01 && abs(R.x) > .02) {
          float side = sign(R.x), tt = (side * 2. - vW.x) / R.x;
          vec3 H = vW + R * tt;
          if (tt > 0. && H.y > .7 && H.y < 13. && H.z > -62. && H.z < -8.) {
            float slot = floor(H.z * .55) + (side > 0. ? 7. : 0.), row = floor(H.y * .38);
            vec2 ruv = vec2(fract(H.z * .55) + rip, fract(H.y * .38) + rip * .5);
            float on = step(.4, hash(vec2(slot, row))) * step(.08, ruv.x) * step(ruv.x, .92) * step(.1, ruv.y) * step(ruv.y, .9);
            vec3 rc = adLandBlur(mod(slot * 3. + row * 5., uNL), ruv, 2.5 + tt * .15);
            c += rc * on * wet * fres * (1.25 - .5 * smoothstep(.5, 3., tt)) * smoothstep(13., 6., H.y);
          }
        }
        // warm light spilling out of the building entrances onto the plaza
        float ddz = mod(vW.z - (${zMin.toFixed(1)}), uSt) - uSt * .5;
        float pool2 = exp(-ddz * ddz / .02) * smoothstep(1.45, 1.99, abs(vW.x)) * step(abs(vW.x), 2.) * step(-60., vW.z) * step(vW.z, -10.);
        c += vec3(1., .78, .5) * .2 * pool2 * (.7 + .3 * wet);
        // sodium lamps and headlights catching the wet street everywhere else
        c += vec3(1., .66, .36) * .05 * wet * fres * road * (.6 + .4 * step(.5, fract(vW.z / 1.3)));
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

  // ---------- traffic signals + pedestrian signals on every Midtown corner (green waves up the avenues) ----------
  const sigPos = [], sigA = [];
  for (let k = -Math.floor(xSpan / AVE); k <= Math.floor(xSpan / AVE); k++) {
    for (let z = zMin + STREET; z < zMax; z += STREET) {
      if (z < -150) continue;
      const m = Math.round((z - zMin) / STREET), ph = m * 0.045 + k * 0.013;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const x = k * AVE + sx * (AVE_W * 0.5 + 0.06), zz = z + sz * (ST_W * 0.5 + 0.06);
        sigPos.push(x, 0.34, zz); sigA.push(0, ph);                          // signal for avenue traffic
        sigPos.push(x + sx * 0.03, 0.31, zz + sz * 0.03); sigA.push(1, ph);  // signal for cross-street traffic
        sigPos.push(x, 0.2, zz + sz * 0.05); sigA.push(2, ph);               // pedestrian head, crossing the street
      }
    }
  }
  const sigGeo = new THREE.BufferGeometry();
  sigGeo.setAttribute('position', new THREE.Float32BufferAttribute(sigPos, 3));
  sigGeo.setAttribute('aG', new THREE.Float32BufferAttribute(sigA, 2));
  const signals = new THREE.Points(sigGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: common,
    vertexShader: /* glsl */`attribute vec2 aG; uniform float uTime; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z;
        float t = fract(uTime / 30. + aG.y), tc = fract(t + .5);
        vec3 G = vec3(.25, 1., .72), Y = vec3(1., .62, .1), R = vec3(1., .1, .06);
        vec3 ave = t < .44 ? G : (t < .5 ? Y : R), crs = tc < .44 ? G : (tc < .5 ? Y : R);
        // Walk while the avenue is green, flashing hand during clearance, solid hand otherwise
        float flash = step(.5, fract(uTime * 1.1));
        vec3 walk = t < .32 ? vec3(.85, .92, 1.) : (t < .44 ? vec3(1., .45, .1) * flash : vec3(1., .45, .1));
        vC = aG.x < .5 ? ave : (aG.x < 1.5 ? crs : walk * .7);
        vA = exp(-d * .02) * (aG.x > 1.5 ? .8 : 1.);
        gl_PointSize = clamp((aG.x > 1.5 ? 20. : 26.) / d, 0., 7.); }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d); gl_FragColor = vec4(vC * a * vA * 1.3, 1.); }`,
  }));
  signals.frustumCulled = false; scene.add(signals);

  const lampGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.0045, 0.007, 0.5, 6).translate(0, 0.25, 0),
    new THREE.BoxGeometry(0.006, 0.006, 0.13).translate(0, 0.5, 0.065),
    new THREE.BoxGeometry(0.016, 0.01, 0.036).translate(0, 0.497, 0.135),
  ]);
  const lampM = [];
  const lampD = new THREE.Object3D();
  for (let k = -Math.floor(xSpan / AVE); k <= Math.floor(xSpan / AVE); k++) {
    for (let z = -150 + (k & 1) * 0.65; z < zMax; z += 1.3) {
      for (const sx of [-1, 1]) {
        lampD.position.set(k * AVE + sx * (AVE_W * 0.5 - 0.03), 0, z);
        lampD.rotation.set(0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0); lampD.updateMatrix(); lampM.push(lampD.matrix.clone());
      }
    }
  }
  const lampMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`varying vec3 vL; varying float vDist; varying vec3 vN; void main(){ vL = position; vN = normal; vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vL; varying float vDist; varying vec3 vN; ${fogGLSL}
      void main(){ vec3 c = vec3(.02, .022, .025) * (.5 + .5 * abs(vN.x));
        if (vL.z > .115 && vN.y < -.5) c = vec3(1., .78, .5) * 2.4;      // the lamp's glowing underside
        gl_FragColor = vec4(applyFog(c, vDist, vL.y), 1.); }`,
  });
  const lampsMesh = new THREE.InstancedMesh(lampGeo, lampMat, lampM.length);
  lampM.forEach((m, i) => lampsMesh.setMatrixAt(i, m));
  lampsMesh.frustumCulled = false; scene.add(lampsMesh);
  const cableGeo = new THREE.BufferGeometry(); cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  scene.add(new THREE.LineSegments(cableGeo, new THREE.LineBasicMaterial({ color: 0x3a4255, transparent: true, opacity: 0.55, fog: false })));

  // ---------- traffic ----------
  const CARS = mobile ? 600 : 1500;
  const pos = [], aT = [], aLane = [];
  for (let i = 0; i < CARS; i++) {
    const onAve = Math.random() < 0.78, dir = Math.random() < 0.5 ? 1 : -1;
    const fixed = onAve ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * (0.2 + Math.random() * 0.35)
                        : (zMin + Math.round(Math.random() * (zMax - zMin) / STREET) * STREET) + dir * (0.08 + Math.random() * 0.14);
    const speed = (onAve ? 1.3 : 0.9) + Math.random() * 1.1, off = Math.random() * 600;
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
  const tallest = parts.filter((b) => b.type !== 2 && b.seed < 0.999).sort((a, b) => (b.y + b.h) - (a.y + a.h)).slice(0, 2);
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
  const wheel = (x, z) => new THREE.CylinderGeometry(0.022, 0.022, 0.018, 12).rotateZ(Math.PI / 2).translate(x, 0.022, z);
  const carGeo = mergeGeometries([
    new THREE.BoxGeometry(0.13, 0.048, 0.28).translate(0, 0.049, 0),          // body
    new THREE.BoxGeometry(0.114, 0.042, 0.15).translate(0, 0.094, -0.012),    // glasshouse
    new THREE.BoxGeometry(0.034, 0.012, 0.018).translate(0, 0.121, -0.01),    // taxi roof sign (flattened on private cars)
    wheel(-0.058, 0.09), wheel(0.058, 0.09), wheel(-0.058, -0.09), wheel(0.058, -0.09),
  ]);
  const cLane = new Float32Array(NCAR * 4), cMisc = new Float32Array(NCAR * 2);
  for (let i = 0; i < NCAR; i++) {
    const onAve = Math.random() < 0.8, dir = Math.random() < 0.5 ? 1 : -1;
    const fixed = onAve ? Math.round((Math.random() * 2 - 1) * xSpan / AVE) * AVE - dir * (0.2 + Math.random() * 0.35)
                        : (zMin + Math.round(Math.random() * (zMax - zMin) / STREET) * STREET) + dir * (0.1 + Math.random() * 0.12);
    cLane.set([onAve ? 1 : 0, fixed, (onAve ? 1.1 : 0.8) + Math.random() * 0.9, dir], i * 4);
    cMisc.set([Math.random() * 600, Math.random() < 0.55 ? 1 : 0], i * 2);
  }
  carGeo.setAttribute('aLane', new THREE.InstancedBufferAttribute(cLane, 4));
  carGeo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(cMisc, 2));
  const carMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uL: { value: zMax - zMin }, uZ0: { value: zMin }, uX: { value: xSpan * 2 } },
    vertexShader: /* glsl */`
      attribute vec4 aLane; attribute vec2 aMisc; uniform float uTime, uL, uZ0, uX;
      varying vec3 vN; varying vec3 vLocal; varying float vTaxi; varying float vDist; varying float vCol; varying vec3 vWp;
      void main(){
        float L = aLane.x > .5 ? uL : uX;
        float s = mod(aMisc.x + uTime * aLane.z * aLane.w, L);
        vec3 lp = position, n = normal, base;
        if (aMisc.y < .5 && lp.y > .116) lp.y = .114;
        vCol = fract(aMisc.x * 7.31);
        if (aLane.x > .5) { base = vec3(aLane.y, 0., uZ0 + s); if (aLane.w < 0.) { lp.z = -lp.z; n.z = -n.z; } }
        else { base = vec3(-uX * .5 + s, 0., aLane.y); lp = vec3(lp.z * sign(aLane.w), lp.y, lp.x); n = vec3(n.z * sign(aLane.w), n.y, n.x); }
        if (aLane.x > .5 && abs(aLane.y) < 1.5) base.x += sign(aLane.y) * 1.15 * smoothstep(3., 1., abs(base.z + 57.));
        vLocal = position; vN = n; vTaxi = aMisc.y;
        vWp = base + lp; vec4 mv = viewMatrix * vec4(base + lp, 1.); vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vLocal; varying float vTaxi; varying float vDist; varying float vCol; varying vec3 vWp;
      ${hashGLSL}
      ${fogGLSL}
      void main(){
        vec3 paint = vCol < .3 ? vec3(.02, .02, .025) : vCol < .5 ? vec3(.32, .33, .35) : vCol < .65 ? vec3(.5, .5, .52) : vCol < .8 ? vec3(.04, .06, .13) : vCol < .9 ? vec3(.3, .03, .03) : vec3(.12, .12, .11);
        vec3 body = vTaxi > .5 ? vec3(.98, .7, .06) : paint;
        // street lighting: warm sodium from above, screen colour from the sides in Times Square
        float tsz = smoothstep(-64., -50., vWp.z) * smoothstep(-2., -12., vWp.z);
        vec3 side = mix(vec3(1., .35, .7), vec3(.3, .7, 1.), .5 + .5 * sin(vWp.z * .4)) * tsz;
        vec3 c = body * (.1 + .32 * max(vN.y, 0.) + .22 * abs(vN.x) * (.3 + side) + .08 * abs(vN.z));
        c += vec3(1., .62, .32) * .025 + pow(max(vN.y, 0.), 6.) * .05 * (vec3(1., .8, .6) + side);   // clear-coat highlight
        bool glassH = vLocal.y > .076 && vLocal.y < .113 && abs(vN.y) < .5;
        if (glassH) c = vec3(.012, .014, .02) + (side + vec3(.3, .25, .2)) * .08 * (.5 + .5 * sin(vWp.z * 9. + vWp.x * 5.));
        if (vLocal.y < .045 && abs(vLocal.x) > .05) c = vec3(.008);                                   // tyres
        float lampY = step(.05, vLocal.y) * step(vLocal.y, .066) * step(.032, abs(vLocal.x)) * step(abs(vLocal.x), .06);
        c += vec3(1., .96, .85) * step(.139, vLocal.z) * lampY * 3. + vec3(1., .06, .04) * step(vLocal.z, -.139) * lampY * 2.2;
        if (vTaxi > .5 && vLocal.y > .116) c = vec3(1., .86, .5) * .5;                             // lit roof medallion sign
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.);
      }`,
  });
  const cars = new THREE.InstancedMesh(carGeo, carMat, NCAR);
  cars.frustumCulled = false; scene.add(cars);

  // ---------- crowds on the Times Square sidewalks ----------
  const NPPL = mobile ? 420 : 1100;
  const pplGeo = mergeGeometries([
    new THREE.BoxGeometry(0.018, 0.078, 0.022).translate(-0.011, 0.039, 0),
    new THREE.BoxGeometry(0.018, 0.078, 0.022).translate(0.011, 0.039, 0),
    new THREE.BoxGeometry(0.05, 0.064, 0.03).translate(0, 0.11, 0),
    new THREE.BoxGeometry(0.012, 0.058, 0.016).translate(-0.031, 0.112, 0),
    new THREE.BoxGeometry(0.012, 0.058, 0.016).translate(0.031, 0.112, 0),
    new THREE.SphereGeometry(0.0135, 10, 8).translate(0, 0.156, 0),
  ]);
  const pplA = new Float32Array(NPPL * 4);
  for (let i = 0; i < NPPL; i++) { const side = Math.random() < 0.5 ? -1 : 1; pplA.set([side * (1.0 + Math.random() * 0.95), Math.random() * 44, (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.22), Math.random()], i * 4); }
  pplGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(pplA, 4));
  const ppl = new THREE.InstancedMesh(pplGeo, new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`attribute vec4 aP; uniform float uTime; varying vec3 vN; varying float vS; varying float vDist; varying float vH; varying vec3 vWp; varying float vX;
      void main(){ vec3 p = position; float ph = uTime * 6.5 * (.8 + abs(aP.z) * 1.5) + aP.w * 40.;
        float leg = step(p.y, .078) * step(abs(p.x), .02), arm = step(.027, abs(p.x)) * step(.08, p.y);
        p.z += sin(ph) * sign(p.x) * (leg * (.078 - p.y) / .078 * .018 - arm * (p.y - .08) / .06 * .01) * sign(aP.z);
        p *= .9 + aP.w * .2; p.y += abs(cos(ph)) * .003;
        vec3 wp = vec3(aP.x, 0., -52. + mod(aP.y + uTime * aP.z, 44.)) + p;
        vN = normal; vS = aP.w; vH = position.y; vX = position.x; vWp = wp; vec4 mv = viewMatrix * vec4(wp, 1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vN; varying float vS; varying float vDist; varying float vH; varying vec3 vWp; varying float vX; ${fogGLSL} ${hashGLSL}
      void main(){
        float h1 = hash(vec2(vS, 1.7)), h2 = hash(vec2(vS, 5.3)), h3 = hash(vec2(vS, 9.1));
        vec3 coat = h1 < .3 ? vec3(.03, .03, .035) : h1 < .45 ? vec3(.08, .09, .12) : h1 < .58 ? vec3(.32, .24, .16) : h1 < .68 ? vec3(.45, .05, .06) : h1 < .78 ? vec3(.55, .55, .52) : h1 < .86 ? vec3(.12, .16, .1) : h1 < .93 ? vec3(.1, .18, .35) : vec3(.6, .45, .1);
        vec3 pants = h2 < .55 ? vec3(.04, .05, .09) : h2 < .85 ? vec3(.025) : vec3(.3, .27, .22);
        vec3 skin = h3 < .25 ? vec3(.55, .38, .28) : h3 < .5 ? vec3(.38, .25, .17) : h3 < .75 ? vec3(.2, .13, .09) : vec3(.62, .46, .36);
        vec3 alb = vH > .142 ? skin : (vH > .078 ? (abs(vX) > .027 && vH < .09 ? skin : coat) : pants);
        if (vH > .16 && (vN.y > .2 || vN.z * sign(vWp.x) < .3)) alb = h2 < .85 ? (h3 < .5 ? vec3(.012) : vec3(.05, .03, .02)) : alb;   // hair                                              // hair / beanie
        vec3 side = mix(vec3(1., .35, .7), vec3(.3, .7, 1.), .5 + .5 * sin(vWp.z * .4 + sign(vN.x)));
        vec3 c = alb * (.12 + .35 * abs(vN.x) * (.4 + side) + .25 * max(vN.y, 0.) * vec3(1., .75, .5) + .1 * abs(vN.z));
        gl_FragColor = vec4(applyFog(c, vDist, 0.), 1.); }`,
  }), NPPL);
  ppl.frustumCulled = false; scene.add(ppl);


  // =====================================================================================
  // Street-level architecture for the Times Square blocks, built from parts the way a
  // facade is actually put together: entrances with sliding doors into lit lobbies,
  // stone piers, ledges and cornices, canvas awnings, and the street furniture of Midtown.
  // =====================================================================================
  const litMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`attribute vec3 aCol; varying vec3 vC; varying vec3 vN; varying vec3 vWp; varying float vDist;
      void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vWp = wp.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vC = aCol;
        vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying vec3 vN; varying vec3 vWp; varying float vDist; ${fogGLSL}
      void main(){ float tsz = smoothstep(-64., -50., vWp.z) * smoothstep(-2., -12., vWp.z);
        vec3 side = mix(vec3(1., .35, .7), vec3(.3, .7, 1.), .5 + .5 * sin(vWp.z * .4)) * tsz;
        vec3 c = vC * (.12 + .32 * max(vN.y, 0.) * vec3(1., .82, .62) + .3 * abs(vN.x) * (.3 + side) + .14 * abs(vN.z) * (.5 + side * .5) + .25 * max(-vN.y, 0.) * vec3(1., .8, .55));
        gl_FragColor = vec4(applyFog(c, vDist, vWp.y), 1.); }`,
  });
  const glowMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: /* glsl */`attribute vec3 aCol; varying vec3 vC; varying float vDist; varying float vY;
      void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vC = aCol; vY = wp.y; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vDist; varying float vY; ${fogGLSL} void main(){ gl_FragColor = vec4(applyFog(vC, vDist * .6, vY), 1.); }`,
  });
  const dummy = new THREE.Object3D();
  function instanced(geo, mat, list) {
    if (!list.length) return null;
    const g = geo.clone(), col = new Float32Array(list.length * 3);
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y || 0, it.z); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      col.set(it.c || [0.3, 0.3, 0.3], i * 3);
    });
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    im.frustumCulled = false; scene.add(im); return im;
  }
  const rnd = (() => { let a = 1234567; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const box1 = new THREE.BoxGeometry(1, 1, 1);

  // facades that front Broadway / Seventh Ave inside the bowtie
  const fronts = parts.filter((b) => b.y === 0 && b.z < -8 && b.z > -62 && Math.abs(Math.abs(b.x) - b.w / 2 - 2.0) < 0.03 && b.d > 0.8);
  const doors = [];
  for (let z = zMin + STREET * 0.5; z < -10; z += STREET) {
    if (z < -60) continue;
    for (const sd of [-1, 1]) {
      for (const off of [0, rnd() < 0.5 ? -0.78 : 0.78]) {
        if (off && rnd() < 0.45) continue;
        const zz = z + off + (off ? 0 : (rnd() - 0.5) * 0.2);
        const f = fronts.find((b) => Math.sign(b.x) === sd && Math.abs(b.z - zz) < b.d / 2 - 0.26);
        if (f) doors.push({ s: sd, z: zz, ph: rnd(), per: 13 + rnd() * 6 });
      }
    }
  }
  const nearDoor = (sd, z, r) => doors.some((d) => d.s === sd && Math.abs(d.z - z) < r);

  const piers = [], ledges = [], awnings = [], valances = [];
  const canvas = [[0.34, 0.035, 0.04], [0.04, 0.16, 0.08], [0.03, 0.05, 0.15], [0.03, 0.03, 0.035], [0.4, 0.22, 0.05]];
  fronts.forEach((b) => {
    const sd = Math.sign(b.x), fx = sd * 2.0, z0 = b.z - b.d / 2 + 0.04, z1 = b.z + b.d / 2 - 0.04;
    const stone = [0.3 + b.seed * 0.08, 0.27 + b.seed * 0.05, 0.23];
    ledges.push({ x: fx - sd * 0.012, y: 0.465, z: b.z, sx: 0.024, sy: 0.018, sz: z1 - z0, c: stone });
    ledges.push({ x: fx - sd * 0.018, y: 0.615, z: b.z, sx: 0.036, sy: 0.026, sz: z1 - z0, c: stone });
    ledges.push({ x: fx - sd * 0.008, y: 0.03, z: b.z, sx: 0.016, sy: 0.06, sz: z1 - z0, c: [stone[0] * 0.7, stone[1] * 0.7, stone[2] * 0.7] });
    for (let z = Math.ceil(z0 / 0.5) * 0.5; z <= z1; z += 0.5) {
      if (nearDoor(sd, z, 0.2)) continue;
      piers.push({ x: fx - sd * 0.014, y: 0.235, z, sx: 0.028, sy: 0.47, sz: 0.045, c: stone });
    }
    for (let z = Math.ceil(z0 / 0.5) * 0.5 + 0.25; z < z1 - 0.2; z += 0.5) {
      if (nearDoor(sd, z, 0.42) || rnd() > 0.38) continue;
      const c = canvas[(rnd() * canvas.length) | 0];
      awnings.push({ x: fx - sd * 0.05, y: 0.43, z, rz: sd * 0.42, sx: 0.105, sy: 0.007, sz: 0.43, c });
      valances.push({ x: fx - sd * 0.096, y: 0.405, z, sx: 0.004, sy: 0.028, sz: 0.43, c });
    }
  });
  instanced(box1, litMat, piers); instanced(box1, litMat, ledges); instanced(box1, litMat, awnings); instanced(box1, litMat, valances);

  // ---- entrances: frame, canopy with downlights, glowing sign, and a lit lobby/mall behind sliding glass ----
  const frames = [], canopies = [], downl = [], signs = [];
  const signCols = [[1, 0.95, 0.85], [0.4, 0.9, 1], [1, 0.45, 0.6], [1, 0.75, 0.3], [0.6, 1, 0.75]];
  doors.forEach((d) => {
    const fx = d.s * 2.0, metal = [0.07, 0.07, 0.08];
    frames.push({ x: fx - d.s * 0.016, y: 0.108, z: d.z - 0.158, sx: 0.032, sy: 0.216, sz: 0.016, c: metal });
    frames.push({ x: fx - d.s * 0.016, y: 0.108, z: d.z + 0.158, sx: 0.032, sy: 0.216, sz: 0.016, c: metal });
    frames.push({ x: fx - d.s * 0.016, y: 0.222, z: d.z, sx: 0.032, sy: 0.016, sz: 0.332, c: metal });
    canopies.push({ x: fx - d.s * 0.06, y: 0.25, z: d.z, sx: 0.12, sy: 0.014, sz: 0.46, c: [0.09, 0.09, 0.1] });
    for (let k = -2; k <= 2; k++) downl.push({ x: fx - d.s * 0.07, y: 0.2425, z: d.z + k * 0.09, sx: 0.022, sy: 0.002, sz: 0.022, c: [3, 2.5, 1.8] });
    signs.push({ x: fx - d.s * 0.006, y: 0.29, z: d.z, sx: 0.01, sy: 0.04, sz: 0.38, c: signCols[(rnd() * signCols.length) | 0].map((v) => v * 1.6) });
  });
  instanced(box1, litMat, frames); instanced(box1, litMat, canopies); instanced(box1, glowMat, downl); instanced(box1, glowMat, signs);

  const doorTiming = /* glsl */`
    float dOpen(float t){ return smoothstep(.4, .46, t) * (1. - smoothstep(.6, .68, t)); }
    float doorOpen(vec4 d){ float t = fract(uTime / d.w + d.z); return max(dOpen(t), dOpen(fract(t + .5))); }`;
  if (doors.length) {
    const dA = new Float32Array(doors.length * 4);
    const lobbyGeo = new THREE.PlaneGeometry(0.3, 0.2).translate(0, 0.1, 0.003);
    const lobby = new THREE.InstancedMesh(lobbyGeo, new THREE.ShaderMaterial({
      uniforms: common,
      vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vWp; varying float vDist; varying vec4 vD;
        void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vWp = wp.xyz; vD = aD; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform float uTime; varying vec3 vWp; varying float vDist; varying vec4 vD; ${fogGLSL} ${hashGLSL}
        void main(){
          // look *into* a real room behind the doorway: atrium with shopfronts, tiled floor, light coves
          float s = vD.x, zd = vD.y; vec3 P = vWp, dir = normalize(vWp - cameraPosition);
          float tb = (s * 2.75 - P.x) / dir.x;
          float ty = dir.y > 0. ? (.34 - P.y) / dir.y : (-P.y) / min(dir.y, -1e-4);
          float tz = (zd + sign(dir.z) * .7 - P.z) / (abs(dir.z) < 1e-4 ? 1e-4 : dir.z);
          float t = min(tb, min(ty, tz)); vec3 H = P + dir * t; vec3 c;
          if (t == tb) {
            float u = H.z - zd, seg = floor(u / .24), fu = fract(u / .24);
            vec3 shop = mix(vec3(1., .82, .6), pal(hash(vec2(seg, zd)) * 5.), .45);
            float win = step(.08, fu) * step(fu, .92) * step(.02, H.y) * step(H.y, .2);
            c = mix(vec3(.16, .13, .11), shop * (.75 + .25 * H.y / .2), win);
            c = mix(c, pal(hash(vec2(seg, 3.)) * 5.) * 1.1, step(.225, H.y) * step(H.y, .25) * step(.15, fu) * step(fu, .85));
            for (int k = 0; k < 5; k++) {                           // shoppers strolling past inside
              float fk = float(k), zs = -.65 + fract(uTime * (.018 + fk * .006) * (mod(fk, 2.) * 2. - 1.) + hash(vec2(fk, zd))) * 1.3;
              float body = step(abs(u - zs), .011) * step(H.y, .14) + step(length(vec2(u - zs, H.y - .153) * vec2(1., .9)), .011);
              c = mix(c, vec3(.03, .028, .03), clamp(body, 0., 1.));
            }
          } else if (t == ty && dir.y < 0.) {
            vec2 tl = abs(fract(H.xz * 9.) - .5);
            c = vec3(.2, .17, .14) * (.8 + .2 * hash(floor(H.xz * 9.))) + vec3(1., .85, .65) * .35 * step(.86, fract(H.z * 5.)) * (.5 + .5 * sin(H.x * 30.));
            c *= .85 + .15 * step(.47, max(tl.x, tl.y));
          } else if (t == ty) {
            c = vec3(.05, .045, .04) + vec3(1.2, 1., .8) * step(.82, fract(H.x * 6.)) * step(.1, fract(H.z * 3.));
          } else {
            c = vec3(.24, .2, .16) + vec3(1., .8, .55) * .2 * smoothstep(.3, .15, abs(H.y - .2));
          }
          c *= exp(-t * .55) * 1.15 + .05;
          gl_FragColor = vec4(applyFog(c, vDist * .7, P.y), 1.);
        }`,
    }), doors.length);
    doors.forEach((d, i) => {
      dummy.position.set(d.s * 1.997, 0, d.z); dummy.rotation.set(0, d.s > 0 ? -Math.PI / 2 : Math.PI / 2, 0); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); lobby.setMatrixAt(i, dummy.matrix); dA.set([d.s, d.z, d.ph, d.per], i * 4);
    });
    lobbyGeo.setAttribute('aD', new THREE.InstancedBufferAttribute(dA, 4));
    lobby.frustumCulled = false; scene.add(lobby);

    // sliding glass leaves, synced to the people walking through them
    const panelGeo = new THREE.BoxGeometry(0.075, 0.2, 0.005).translate(0, 0.1, 0.009);
    const pA = new Float32Array(doors.length * 2 * 5);
    const panels = new THREE.InstancedMesh(panelGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: common,
      vertexShader: /* glsl */`attribute vec4 aD; attribute float aPan; uniform float uTime; varying vec2 vUv; varying float vDist; varying float vY; ${doorTiming}
        void main(){ vec3 p = position; p.x += aPan * (.0375 + doorOpen(aD) * .073); vUv = uv;
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.); vY = wp.y; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`varying vec2 vUv; varying float vDist; varying float vY; ${fogGLSL}
        void main(){ float edge = step(vUv.x, .06) + step(.94, vUv.x) + step(vUv.y, .04) + step(.96, vUv.y) + step(abs(vUv.y - .45), .015);
          vec3 c = edge > 0. ? vec3(.11, .11, .12) : vec3(.5, .6, .7) * .12 * (.6 + .4 * vUv.y);
          gl_FragColor = vec4(applyFog(c, vDist, vY), edge > 0. ? 1. : .32); }`,
    }), doors.length * 2);
    const panA = new Float32Array(doors.length * 2), panD = new Float32Array(doors.length * 2 * 4);
    doors.forEach((d, i) => {
      dummy.position.set(d.s * 1.997, 0, d.z); dummy.rotation.set(0, d.s > 0 ? -Math.PI / 2 : Math.PI / 2, 0); dummy.updateMatrix();
      for (let k = 0; k < 2; k++) { panels.setMatrixAt(i * 2 + k, dummy.matrix); panA[i * 2 + k] = k ? 1 : -1; panD.set([d.s, d.z, d.ph, d.per], (i * 2 + k) * 4); }
    });
    panelGeo.setAttribute('aD', new THREE.InstancedBufferAttribute(panD, 4));
    panelGeo.setAttribute('aPan', new THREE.InstancedBufferAttribute(panA, 1));
    panels.frustumCulled = false; panels.renderOrder = 2; scene.add(panels);

    // people walking in and out through the doors (two pairs per entrance, half a cycle apart)
    const NW = doors.length * 4, wD = new Float32Array(NW * 4), wK = new Float32Array(NW * 2);
    doors.forEach((d, i) => {
      for (let k = 0; k < 4; k++) { wD.set([d.s, d.z, d.ph + (k >> 1) * 0.5, d.per], (i * 4 + k) * 4); wK.set([k & 1, rnd()], (i * 4 + k) * 2); }
    });
    const walkGeo = pplGeo.clone();
    walkGeo.setAttribute('aD', new THREE.InstancedBufferAttribute(wD, 4));
    walkGeo.setAttribute('aK', new THREE.InstancedBufferAttribute(wK, 2));
    const walkers = new THREE.InstancedMesh(walkGeo, new THREE.ShaderMaterial({
      uniforms: common,
      vertexShader: /* glsl */`attribute vec4 aD; attribute vec2 aK; uniform float uTime;
        varying vec3 vN; varying float vS; varying float vDist; varying float vH; varying vec3 vWp; varying float vX;
        void main(){
          float s = aD.x, zd = aD.y, t = fract(uTime / aD.w + aD.z), vis = 1.;
          vec3 A = vec3(s * 1.33, 0., zd - 1.7), B = vec3(s * 1.33, 0., zd), C = vec3(s * 2.07, 0., zd);
          vec3 C2 = vec3(s * 2.07, 0., zd + .035), D = vec3(s * 1.42, 0., zd + .035), E = vec3(s * 1.42, 0., zd + 1.9);
          vec3 at; vec2 dir;
          if (aK.x < .5) {
            if (t < .38) { at = mix(A, B, t / .38); dir = vec2(0., 1.); }
            else if (t < .54) { at = mix(B, C, (t - .38) / .16); dir = vec2(s, 0.); }
            else { at = C; dir = vec2(s, 0.); vis = 0.; }
          } else {
            if (t < .5) { at = C2; dir = vec2(-s, 0.); vis = 0.; }
            else if (t < .66) { at = mix(C2, D, (t - .5) / .16); dir = vec2(-s, 0.); }
            else { at = mix(D, E, (t - .66) / .34); dir = vec2(0., 1.); }
          }
          vec3 p = position; float ph = uTime * 7.5 + aK.y * 40.;
          float leg = step(p.y, .078) * step(abs(p.x), .02), arm = step(.027, abs(p.x)) * step(.08, p.y);
          p.z += sin(ph) * sign(p.x) * (leg * (.078 - p.y) / .078 * .018 - arm * (p.y - .08) / .06 * .01);
          p *= (.9 + aK.y * .2) * vis; p.y += abs(cos(ph)) * .003 * vis;
          vec3 w = vec3(p.x * dir.y + p.z * dir.x, p.y, -p.x * dir.x + p.z * dir.y);
          vN = vec3(normal.x * dir.y + normal.z * dir.x, normal.y, -normal.x * dir.x + normal.z * dir.y);
          vS = aK.y; vH = position.y; vX = position.x; vWp = at + w;
          vec4 mv = viewMatrix * vec4(vWp, 1.); vDist = -mv.z; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: ppl.material.fragmentShader,
    }), NW);
    walkers.frustumCulled = false; scene.add(walkers);
  }

  // ---- Midtown street furniture: hydrants, litter baskets, newspaper boxes, security bollards, planters ----
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
  const hyd = [], hydCap = [], bins = [], news = [], bolls = [], planters = [], greens = [];
  for (const sd of [-1, 1]) {
    for (let z = -62; z < 4; z += 0.16) if (z < -8 || Math.abs(sd) > 0) { if (z > -62 && z < -8) bolls.push({ x: sd * 0.985, z, sx: 0.006, sy: 0.034, sz: 0.006, c: [0.08, 0.08, 0.09] }); }
    for (let z = -64; z < 8; z += STREET) {
      const zc = z + rnd() * 1.6;
      if (rnd() < 0.7) { const red = rnd() < 0.7; hyd.push({ x: sd * 0.69, z: zc, sx: 0.011, sy: 0.034, sz: 0.011, c: red ? [0.5, 0.06, 0.04] : [0.6, 0.45, 0.06] }); hydCap.push({ x: sd * 0.69, y: 0.034, z: zc, sx: 0.014, sy: 0.009, sz: 0.014, c: red ? [0.5, 0.06, 0.04] : [0.6, 0.45, 0.06] }); }
      const zb = z + rnd() * 2.2; bins.push({ x: sd * 0.7, z: zb, sx: 0.014, sy: 0.047, sz: 0.014, c: [0.07, 0.17, 0.09] });
      if (rnd() < 0.6) { const zn = z + rnd() * 2.2; const nc = [[0.5, 0.05, 0.05], [0.05, 0.12, 0.35], [0.55, 0.45, 0.06], [0.45, 0.45, 0.47]][(rnd() * 4) | 0];
        for (let k = 0; k < 3; k++) news.push({ x: sd * 0.71, y: 0.024, z: zn + k * 0.028, sx: 0.024, sy: 0.048, sz: 0.024, c: nc }); }
      if (z > -60 && z < -12) for (let k = 0; k < 2; k++) { const zp = z + 0.5 + rnd() * 1.5, xp = sd * (1.2 + rnd() * 0.5);
        planters.push({ x: xp, y: 0.016, z: zp, sx: 0.09, sy: 0.032, sz: 0.09, c: [0.2, 0.19, 0.18] });
        greens.push({ x: xp, y: 0.04, z: zp, sx: 0.08, sy: 0.022, sz: 0.08, c: [0.05, 0.12, 0.05] }); }
    }
  }
  instanced(cyl, litMat, hyd); instanced(cyl, litMat, hydCap); instanced(cyl, litMat, bins); instanced(box1, litMat, news);
  instanced(cyl, litMat, bolls); instanced(box1, litMat, planters); instanced(box1, litMat, greens);

  // ---------- slow, cab-heavy traffic through Times Square ----------
  const NCAB = mobile ? 70 : 150;
  const cabGeo = carGeo.clone();
  const cabLane = new Float32Array(NCAB * 4), cabMisc = new Float32Array(NCAB * 2);
  for (let i = 0; i < NCAB; i++) { const dir = Math.random() < 0.5 ? 1 : -1; cabLane.set([1, -dir * (0.2 + Math.random() * 0.35), 0.45 + Math.random() * 0.7, dir], i * 4); cabMisc.set([Math.random() * 44, Math.random() < 0.8 ? 1 : 0], i * 2); }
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
    for (let side = 0; side < 2; side++) { emPos.push(x + (side - 0.5) * 0.08, 0.17, off); emA.push(dir * (3.2 + i * 0.4), side); }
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
    const inner = Math.abs(b.x) - b.w / 2; if (inner > 2.4 || b.z > -24 || Math.random() < 0.72) return;   // a few, at the heart of the square
    const side = Math.sign(b.x), w = 0.46 + Math.random() * 0.14, h = w * 1.7778;
    tsList.push({ x: side * (inner - w / 2 - 0.03), y: 1.15 + Math.random() * 1.4, z: b.z + (Math.random() - 0.5) * Math.max(0, b.d - 0.7), w, h, portrait: true });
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

  // ---------- the portal you walk into at the end of Times Square (One Times Square, south face) ----------
  // a tall door of dark glass-metal: an identity scan sweeps it, the seam ignites, the leaves part and
  // dissolve into light, and a tunnel of light rushes toward you
  const uEnter = { value: 0 };
  const fz = -57 + 1.1, DW = 0.62, DH = 0.5, ASP = (DW / DH).toFixed(3);
  const vsUv = /* glsl */`varying vec2 vUv; varying float vDist; varying vec3 vWp; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vWp = wp.xyz; vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
  const tunnel = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), new THREE.ShaderMaterial({
    uniforms: { ...common, uEnter }, vertexShader: vsUv,
    fragmentShader: /* glsl */`uniform float uEnter, uTime; varying vec2 vUv;
      void main(){
        vec2 q = (vUv - vec2(.5, .42)) * vec2(${ASP}, 1.);
        float d = max(abs(q.x) / ${ASP}, abs(q.y)) * 2.;
        float z = 1. / max(d, .03);
        float rings = smoothstep(.44, .5, abs(fract(z * .55 - uTime * (.35 + uEnter * 2.2)) - .5)) * smoothstep(.02, .3, d);
        float rays = pow(abs(sin(atan(q.y, q.x) * 9. + uTime * .2)), 30.) * .25 * d;
        vec3 core = mix(vec3(.45, .8, 1.), vec3(1., .98, .94), smoothstep(.7, 0., d));
        vec3 c = core * (.18 + 1.1 * smoothstep(1., 0., d)) + vec3(.45, .85, 1.) * (rings * 1.3 + rays) * (1.15 - d);
        gl_FragColor = vec4(c * (.55 + 3.2 * uEnter), 1.);
      }`,
  }));
  tunnel.visible = false;   // the real corridor is behind the leaves now
  const leafMat = (side) => new THREE.ShaderMaterial({
    uniforms: { ...common, uEnter, uSide: { value: side } }, vertexShader: vsUv,
    fragmentShader: /* glsl */`uniform float uEnter, uTime, uSide; varying vec2 vUv; ${hashGLSL}
      void main(){
        float inner = uSide > 0. ? vUv.x : 1. - vUv.x;                     // 0 at the seam
        float open = smoothstep(.38, 1., uEnter);
        float n = hash(floor(vUv * vec2(26., 40.)));
        float dis = inner * .85 + n * .25;
        if (dis < open * 1.25) discard;                                     // leaves dissolve from the seam outward
        float burn = smoothstep(.07, 0., dis - open * 1.25) * step(.001, open);
        float groove = step(.965, fract(vUv.y * 11.)) * .5 + step(.97, fract(inner * 4.)) * .35;
        float circ = step(.986, fract(vUv.x * 7. + .3)) * step(.2, vUv.y);
        float pulse = circ * step(.92, fract(vUv.y * 2.2 - uTime * .55 + floor(vUv.x * 7.) * .37));
        float seam = exp(-inner * 45.) * (1. + 3.5 * smoothstep(.15, .4, uEnter));
        float sy = 1. - uEnter / .36, scan = smoothstep(.025, 0., abs(vUv.y - sy)) * step(uEnter, .36) * step(.002, uEnter);
        float rim = step(1. - .035, inner) + step(vUv.y, .025) + step(.975, vUv.y);
        vec3 c = vec3(.018, .022, .03) + vec3(.05, .06, .075) * groove + vec3(.25, .75, 1.) * (circ * .22 + pulse * 1.4);
        c += vec3(.6, .9, 1.) * seam + vec3(.5, .9, 1.) * scan * 2.4 + vec3(1., .95, .85) * burn * 3.;
        c = mix(c, vec3(.06, .065, .075), clamp(rim, 0., 1.));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const leaves = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(DW / 2, DH), leafMat(sx)); m.position.set(sx * DW / 4, DH / 2, fz + 0.012); scene.add(m); return m; });
  // frame: thick dark metal with an inner rim of light that chases around the opening
  const rimMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uEnter }, vertexShader: vsUv,
    fragmentShader: /* glsl */`uniform float uEnter, uTime; varying vec3 vWp;
      void main(){ float s = vWp.y * 3. + abs(vWp.x) * 3.;
        float chase = pow(.5 + .5 * sin(s * 18. - uTime * 5.), 10.);
        gl_FragColor = vec4(vec3(.55, .9, 1.) * (1.3 + chase * 2.6 + uEnter * 2.), 1.); }`,
  });
  const metal = new THREE.MeshBasicMaterial({ color: 0x0b0d11 });
  const T = 0.035;
  [[0, DH + T / 2, DW + 2 * T, T], [-(DW / 2 + T / 2), DH / 2, T, DH], [DW / 2 + T / 2, DH / 2, T, DH]].forEach(([x, y, w, h]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), metal); m.position.set(x, y, fz + 0.025); scene.add(m);
  });
  [[0, DH + 0.004, DW + 0.012, 0.008], [-(DW / 2 + 0.004), DH / 2, 0.008, DH], [DW / 2 + 0.004, DH / 2, 0.008, DH], [0, 0.002, DW, 0.006]].forEach(([x, y, w, h]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.054), rimMat); m.position.set(x, y, fz + 0.026); scene.add(m);
  });
  // monogram plate above the portal
  {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = '#05070a'; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#7fe8ff'; x.lineWidth = 3; x.strokeRect(6, 6, 500, 116);
    x.fillStyle = '#eafcff'; x.font = '800 64px Geist, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('K D', 256, 60);
    x.fillStyle = '#7fe8ff'; x.font = '500 15px "Geist Mono", monospace'; x.fillText('ALWAYS LEARNING  ·  ALWAYS BUILDING', 256, 104);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.8, 1.8, 1.8) }));
    m.position.set(0, DH + 0.12, fz + 0.03); scene.add(m);
  }
  // light pouring out onto the plaza
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(DW * 2.2, 1.1), new THREE.ShaderMaterial({
    uniforms: { ...common, uEnter }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vsUv,
    fragmentShader: /* glsl */`uniform float uEnter; varying vec2 vUv;
      void main(){ float f = (1. - vUv.y) ; float w = smoothstep(.5, .12, abs(vUv.x - .5) - f * .12);
        gl_FragColor = vec4(vec3(.55, .85, 1.) * w * exp(-f * 3.) * (.05 + .3 * uEnter), 1.); }`,
  }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.003, fz + 0.55); scene.add(spill);
  const rail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.09), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: vsUv,
    fragmentShader: /* glsl */`varying vec2 vUv; void main(){ float top = step(.9, vUv.y); gl_FragColor = top > 0. ? vec4(1.6, 1.9, 2.2, 1.) : vec4(.4, .6, .8, .08); }` }));
  rail.visible = false;
  // the sky deck: a glass floor with inlaid light lines and a glowing edge, cantilevered off the roof
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.7), new THREE.ShaderMaterial({ vertexShader: vsUv, transparent: true, depthWrite: false,
    fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vWp; void main(){ if (length(vWp.xz - vec2(0., -57.3)) < .2) discard; vec2 g = abs(fract(vUv * vec2(7., 9.)) - .5); float line = step(.494, max(g.x, g.y));
      float edge = step(vUv.x, .004) + step(.996, vUv.x) + step(vUv.y, .003) + step(.997, vUv.y);
      float ring = smoothstep(.012, 0., abs(length(vWp.xz - vec2(0., -57.3)) - .215));
      float sky = step(-55.9, vWp.z);   // the cantilevered glass skywalk beyond the south face
      vec3 c = vec3(.012, .016, .024) + vec3(.35, .7, 1.) * line * 0. + vec3(.5, .8, 1.) * (edge * .12 + ring * .25) + vec3(.5, .85, 1.) * smoothstep(.006, 0., abs(vWp.z + 55.9)) * .3;
      gl_FragColor = vec4(c, mix(.93, .1 + edge * .8, sky)); }` }));
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 30.004, -56.75); deck.renderOrder = 4; scene.add(deck);
  const railM = new THREE.ShaderMaterial({ vertexShader: vsUv, transparent: true, depthWrite: false,
    fragmentShader: /* glsl */`varying vec2 vUv; void main(){ float top = step(.95, vUv.y); gl_FragColor = top > 0. ? vec4(.16, .24, .3, 1.) : vec4(.3, .5, .7, .03); }` });
  [[0, -55.4, 1.7, 0], [0, -58.1, 1.7, 0], [-0.85, -56.75, 2.7, Math.PI / 2], [0.85, -56.75, 2.7, Math.PI / 2]].forEach(([x, z, w, ry]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.075), railM); m.position.set(x, 30.0375, z); m.rotation.y = ry; scene.add(m);
  });

  return {
    setEnter(v) { uEnter.value = v; const o = Math.max(0, (v - 0.38) / 0.62); leaves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (DW / 4 + o * 0.08); }); },
    update(t, camPos) {
      uTime.value = t; if (camPos) sky.position.copy(camPos);
      helis.forEach((h) => h(t)); heliLightGeo.attributes.position.needsUpdate = true;
      beams.forEach((m) => { const ph = m.userData.ph; m.rotation.z = Math.sin(t * 0.16 + ph) * 0.5; m.rotation.x = Math.cos(t * 0.12 + ph * 1.3) * 0.35; });
    },
  };
}
